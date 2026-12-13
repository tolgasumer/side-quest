import type { CommandSpec, Elements, On, PaneOpenArgs, PluginOptions, RenderSurface } from 'claude-code'

import { actionOf } from './pets/actions'
import { cardText, footerLine, repoNameOf } from './pets/card'
import { AFFINITY_LABELS, speciesOf } from './pets/catalog'
import { PANE_ID, SAVE_KEY, SHARE_BASE } from './pets/constants'
import { activeOwned, applyAction, ensureStarter, renameActive, setActive } from './pets/engine'
import { feedbackOf, type Feedback } from './pets/feedback'
import { chooseKeepsake } from './pets/keepsake'
import { cleanNickname } from './pets/names'
import { encodePostcard, postcardOf, shareUrlOf, decodePostcard } from './pets/postcard'
import { rankOf } from './pets/rank'
import { defaultSave, isFutureSave, mergeSaves, normalizeSave } from './pets/save'
import { optionsOf, type Options } from './pets/settings'
import { bandView, paneView, widgetView, type Kit, type PaneActions } from './pets/sheet'
import type { Action, Hatch, Save, Tab, ToolEvent } from './pets/types'
import type { Postcard } from './pets/postcard'

/** Cells a self-opened pane needs before the engine seats it beside the transcript. */
const AUTO_OPEN_COLUMNS = 144
const TOAST_MS = 6000

const nowMs = (): number => Date.now()

/** The engine as `session.start` bound it, so the rest of the module is plain functions over a small surface. */
type Engine = {
  storeRead: (key: string) => Promise<{ value: unknown; version: number }>
  storeWrite: (key: string, value: unknown, ifVersion: number) => Promise<{ isSet: boolean; version: number }>
  registerCommand: (spec: CommandSpec) => Promise<unknown>
  openPane: (pane: PaneOpenArgs) => Promise<unknown>
  invalidate: () => void
  log: (text: string) => void
  toast: (text: string, timeoutMs: number) => void
}

const wholeOf = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

type Raw = Record<string, unknown>

const rawOf = (value: unknown): Raw =>
  typeof value === 'object' && value !== null ? (value as Raw) : ({} as Raw)

/** The source of one notebook cell, from the notebook JSON read before an edit. */
function notebookSourceOf(text: string, cellId: string): string {
  if (text === '' || cellId === '') return ''

  try {
    const notebook = rawOf(JSON.parse(text) as unknown)
    const cells = Array.isArray(notebook.cells) ? notebook.cells : []
    const cell = cells.map(rawOf).find(entry => textOf(entry.id) === cellId)

    if (cell === undefined) return ''

    const source = cell.source

    return Array.isArray(source) ? source.map(textOf).join('') : textOf(source)
  } catch {
    return ''
  }
}

/** The tool call as this mod reads it. The engine's event is a union this narrows by hand. */
function toolEventOf(eventRaw: unknown, resultRaw: unknown, priorText = ''): ToolEvent | null {
  const event = rawOf(eventRaw)
  const answer = rawOf(resultRaw)
  const tool = textOf(event.tool)

  if (tool === '') return null

  const edits = Array.isArray(event.edits)
    ? event.edits.map(entry => {
        const edit = rawOf(entry)

        return { old: textOf(edit.old_string), next: textOf(edit.new_string) }
      })
    : []

  return {
    tool,
    command: textOf(event.command),
    filePath: textOf(event.file_path) || textOf(event.notebook_path),
    oldText: priorText !== '' ? priorText : textOf(event.old_string),
    newText: textOf(event.new_string) || textOf(event.content) || textOf(event.new_source),
    edits,
    isError: answer.isError === true || answer.deny !== undefined,
    at: nowMs(),
  }
}

const TAB_WORDS: Record<string, Tab> = {
  familiar: 'familiar',
  pet: 'familiar',
  sheet: 'familiar',
  home: 'familiar',
  keep: 'familiar',
  keepsake: 'familiar',
  guide: 'guide',
  field: 'guide',
  codex: 'guide',
  log: 'log',
  deeds: 'log',
  history: 'log',
}

/**
 * Registers the game: the save, the one-bar egg engine, the band, the field
 * guide and two commands.
 *
 * Play spends no tokens: every hook observes and draws, and no command returns
 * text except `/card`, which the person asked for.
 *
 * @param on the engine's registrar
 * @param raw the plugin's options as the settings hold them
 */
export function register(on: On, raw: PluginOptions) {
  const options: Options = optionsOf(raw)
  let engine: Engine | null = null
  let save: Save | null = null
  let visitor: Postcard | null = null
  let version = 0
  let isDirty = false
  let isOpen = false
  let tab: Tab = 'familiar'
  let isAutoOpenTried = false
  let sessionCwd = 'session'
  let sessionRoot = ''
  /** The last hatch, held on the band until the keeper does something else. */
  let ceremony: Hatch | null = null
  /** The last earning action, held for the current turn. */
  let gain: Feedback | null = null
  /** One flush at a time, so two hooks cannot race the same version. */
  let flushQueue: Promise<void> = Promise.resolve()
  /** A failed read means the next write must look at the store before trusting itself. */
  let isStoreUnreadable = false
  /** A save from a newer build is left alone rather than silently downgraded. */
  let isFutureSaveBlocked = false

  function draw(): void {
    engine?.invalidate()
  }

  function repoSeed(): string {
    if (sessionRoot !== '') return sessionRoot
    if (sessionCwd !== '') return sessionCwd

    return 'session'
  }

  function flush(): Promise<void> {
    const run = flushQueue.then(flushOnce)

    flushQueue = run.catch(() => undefined)

    return run
  }

  async function flushOnce(): Promise<void> {
    const bound = engine

    if (bound === null || isFutureSaveBlocked) return

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const target = save

      if (target === null || !isDirty) return

      try {
        let value = target

        if (isStoreUnreadable) {
          const read = await bound.storeRead(SAVE_KEY)

          if (isFutureSave(read.value)) {
            isFutureSaveBlocked = true
            isDirty = false

            return
          }

          version = read.version
          isStoreUnreadable = false
          value = mergeSaves(ensureStarter(normalizeSave(read.value, nowMs()), repoSeed(), nowMs()), target)
          save = value
          draw()
        }

        const written = await bound.storeWrite(SAVE_KEY, value, version)

        if (written.isSet) {
          version = written.version
          if (save === target || save === value) isDirty = false

          return
        }

        // Another session wrote first. Keep both guides instead of pasting ours over it.
        const read = await bound.storeRead(SAVE_KEY)

        if (isFutureSave(read.value)) {
          isFutureSaveBlocked = true
          isDirty = false

          return
        }

        version = read.version
        save = mergeSaves(save ?? target, normalizeSave(read.value, nowMs()))
        isDirty = true
        draw()
      } catch {
        // Look again before the next write; never write over a store we could not read.
        isStoreUnreadable = true

        return
      }
    }
  }

  async function load(): Promise<void> {
    const bound = engine

    if (bound === null) return

    let read: { value: unknown; version: number }

    try {
      read = await bound.storeRead(SAVE_KEY)
    } catch {
      // A store that cannot answer must not be written over with a guess.
      isStoreUnreadable = true
      save = defaultSave(nowMs())
      isDirty = false

      return
    }

    isStoreUnreadable = false
    version = read.version

    if (isFutureSave(read.value)) {
      isFutureSaveBlocked = true
      save = defaultSave(nowMs())
      isDirty = false

      try {
        bound.log('Vibe Pets - save is from a newer version; playing without saving')
      } catch {
        // A log line is a nicety; the session must still start.
      }

      return
    }

    isFutureSaveBlocked = false

    const base = normalizeSave(read.value, nowMs())
    const next = ensureStarter(base, repoSeed(), nowMs())

    if (next !== base) {
      const joined = next.roster[0] === undefined ? null : speciesOf(next.roster[0].speciesId)

      isDirty = true
      try {
        if (joined !== null) bound.log(`Vibe Pets — ${joined.name} joined you from this project`)
      } catch {
        // A log line is a nicety; a first session must still start without it.
      }
    }

    save = next
  }

  function ensureSave(): Save {
    if (save === null) save = defaultSave(nowMs())

    return save
  }

  async function openPane(isFocused: boolean): Promise<void> {
    const bound = engine

    if (bound === null) return

    const pane: PaneOpenArgs = {
      id: PANE_ID,
      title: 'Vibe Pets',
      ...(isFocused && { focus: true as const }),
    }

    await bound.openPane(pane).catch(() => undefined)

    isOpen = true
  }

  function applyAndDraw(action: Action): void {
    // Non-read-only shell work with no points is not a deed; leave the reveal
    // and the save alone rather than writing for `npm run build`.
    if (action.kind === 'bash') return

    // A red test is remembered but earns nothing, so it must not eat the last reveal.
    if (action.kind !== 'test-red') ceremony = null

    const current = ensureSave()
    const rankBefore = rankOf(current.stats.hatches).name
    const outcome = applyAction(current, action)

    save = outcome.save
    isDirty = true

    const feedback = feedbackOf(action.kind)

    if (feedback !== null) gain = feedback

    const rankAfter = rankOf(outcome.save.stats.hatches)

    if (rankAfter.name !== rankBefore) {
      const keepsakeNote =
        outcome.save.keepsake !== undefined && outcome.save.keepsake !== null ? ' — keepsake egg ready' : ''

      engine?.toast(`Vibe Pets — promoted to ${rankAfter.name} · Lv. ${rankAfter.level}${keepsakeNote}`, TOAST_MS)
    }

    const hatch = outcome.hatches.at(-1)

    if (hatch !== undefined) {
      ceremony = hatch
      const separator = options.glyphs === 'ascii' ? ' | ' : ' · '
      const typeNote =
        hatch.completedType === null ? '' : ` — ${AFFINITY_LABELS[hatch.completedType]} collection complete`

      engine?.toast(`Vibe Pets — ${hatch.label}${typeNote}${separator}/pets`, TOAST_MS)
    }

    draw()
  }

  function autoOpenIfWide(e: { viewport?: { columns?: number; rows?: number; isFullscreen?: boolean }; props: { maxRows: number } }): void {
    if (options.panel !== 'auto' || isOpen || isAutoOpenTried || save === null) return

    const rows = e.viewport?.rows
    const inferred =
      rows !== undefined && e.props.maxRows > 0 && e.props.maxRows < rows ? true : rows !== undefined ? false : undefined
    const isFullscreen = e.viewport?.isFullscreen ?? inferred
    const columns = e.viewport?.columns

    if (isFullscreen !== true || columns === undefined || columns < AUTO_OPEN_COLUMNS) return

    isAutoOpenTried = true
    void openPane(false)
  }

  // ------------------------------------------------------------------ start

  on('session.start', async ($, e, next) => {
    engine = {
      storeRead: key => $.store.get(key, { isVersioned: true }),
      storeWrite: (key, value, ifVersion) => $.store.set(key, value, { ifVersion }),
      registerCommand: spec => $.command.register(spec),
      openPane: pane => $.ui.open(pane),
      invalidate: () => $.ui.invalidate('ui.render'),
      log: text => $.ui.log(text),
      toast: text => $.ui.toast(text, { timeoutMs: TOAST_MS }),
    }

    sessionCwd = typeof e.cwd === 'string' && e.cwd !== '' ? e.cwd : 'session'
    sessionRoot = await $.session.root().catch(() => sessionCwd)
    visitor = null

    await Promise.all([
      engine
        .registerCommand({
          name: 'pets',
          description: 'Open the Vibe Pets field guide',
          argumentHint: '[pet|guide|log|name|keep|visit]',
          immediate: true,
        })
        .catch(() => undefined),
      engine
        .registerCommand({
          name: 'card',
          description: 'Print a shareable Vibe Pets card',
          argumentHint: '[--footer|--link]',
          immediate: true,
        })
        .catch(() => undefined),
    ])

    await load()

    const result = await next(e)

    return result
  })

  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    isAutoOpenTried = false
    ceremony = null

    try {
      const cwd = await $.session.cwd()

      if (cwd !== '') sessionCwd = cwd

      sessionRoot = await $.session.root().catch(() => sessionCwd)
    } catch {
      // Keep the last known directory when the session cannot answer.
    }

    await load().catch(() => undefined)
    draw()

    return next(e)
  }).catch(($, e, next) => next(e))

  // ------------------------------------------------------------------- play

  on('tool.call', async ($, e, next) => {
    const raw = rawOf(e)
    const tool = textOf(raw.tool)
    let priorText = ''

    // A Write replaces a file without sending its old text, and a NotebookEdit
    // sends only the new cell. Read the target first so a large deletion earns
    // the same four points an Edit would.
    if (tool === 'Write' || tool === 'NotebookEdit') {
      const path = textOf(raw.file_path) || textOf(raw.notebook_path)

      if (path !== '') {
        try {
          const stored = await $.fs.read(path)

          priorText = tool === 'NotebookEdit' ? notebookSourceOf(stored, textOf(raw.cell_id)) : stored
        } catch {
          priorText = ''
        }
      }
    }

    const result = await next(e)

    try {
      const event = toolEventOf(e, result, priorText)

      if (event !== null) {
        const id = textOf(rawOf(e).tool_use_id)
        const action = actionOf(event, options, id === '' ? `${event.tool}:${event.at}` : id)

        if (action !== null) applyAndDraw(action)
      }
    } catch {
      // A shape this build does not send must never break the tool it watched.
    }

    return result
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    await flush().catch(() => undefined)

    if (gain !== null) {
      gain = null
      draw()
    }

    return result
  })

  on('session.end', async ($, e, next) => {
    await flush().catch(() => undefined)

    return next(e)
  })

  // --------------------------------------------------------------- commands

  on('command.run', { command: 'pets' }, async ($, e, next) => {
    const words = e.args.trim().split(/\s+/).filter(word => word !== '')
    const verb = (words[0] ?? '').toLowerCase()

    if (verb === 'name' || verb === 'rename') {
      const current = ensureSave()
      const active = activeOwned(current)
      const nickname = words.slice(1).join(' ')
      const separator = options.glyphs === 'ascii' ? ' | ' : ' · '

      if (active === null) {
        engine?.toast(`Vibe Pets — no pet yet${separator}fill the egg first`, TOAST_MS)

        return {}
      }

      const cleaned = cleanNickname(nickname)

      save = renameActive(current, nickname, nowMs())
      isDirty = true
      draw()
      engine?.toast(`Vibe Pets — ${cleaned === '' ? 'name cleared' : `named ${cleaned}`}${separator}/pets`, TOAST_MS)

      return {}
    }

    if (verb === 'visit') {
      const code = words.slice(1).join(' ')
      const separator = options.glyphs === 'ascii' ? ' | ' : ' · '

      if (code === '') {
        visitor = null
        draw()
        engine?.toast(`Vibe Pets — visitor cleared`, TOAST_MS)

        return {}
      }

      const card = decodePostcard(code)

      if (card === null) {
        visitor = null
        draw()
        engine?.toast(`Vibe Pets — that postcard did not decode`, TOAST_MS)

        return {}
      }

      visitor = card
      draw()
      engine?.toast(`Vibe Pets — ${card.t} is visiting${card.p === undefined ? '' : ` from ${card.p}`}${separator}/pets`, TOAST_MS)

      return {}
    }

    if (options.panel === 'off') {
      const separator = options.glyphs === 'ascii' ? ' | ' : ' · '

      engine?.toast(`Vibe Pets — the guide pane is off${separator}/card still works`, TOAST_MS)

      return {}
    }

    const choice = TAB_WORDS[verb]

    if (choice !== undefined) tab = choice

    await openPane(true)

    return {}
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  on('command.run', { command: 'card' }, async ($, e, next) => {
    const current = ensureSave()
    const words = e.args.trim().toLowerCase().split(/\s+/)
    const wantsFooter = words.includes('--footer')
    const wantsLink = words.includes('--link')
    const repo = repoNameOf(sessionRoot !== '' ? sessionRoot : sessionCwd)

    if (wantsLink) {
      const postcard = postcardOf(current, options, repo)

      return {
        text:
          postcard === null
            ? 'No pet yet. Work fills the egg.'
            : shareUrlOf(encodePostcard(postcard), SHARE_BASE),
      }
    }

    return { text: wantsFooter ? footerLine(current, options, repo) : cardText(current, options, repo) }
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  // ------------------------------------------------------------------ draw

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (save === null || e.props.hasSurvey || e.props.isCollapsed) return next(e)

    autoOpenIfWide(e)

    const theirs = await next(e)

    return bandView(kitOf($.ui.resolve(e)), save, options, Math.max(8, wholeOf(e.props.bodyColumns)), theirs, ceremony, gain)
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE_ID || save === null) return next(e)

    const table = $.ui.resolve(e)
    const columns = Math.max(24, wholeOf(e.props.bodyColumns) - 1)
    const actions: PaneActions = {
      tab: (nextTab) => {
        tab = nextTab
        draw()
      },
      focus: (speciesId) => {
        save = setActive(ensureSave(), speciesId, nowMs())
        isDirty = true
        draw()
      },
      keepsake: (speciesId) => {
        save = chooseKeepsake(ensureSave(), speciesId, nowMs())
        isDirty = true
        draw()
      },
    }

    if (e.props.placement === 'widget') return widgetView(kitOf(table), save, options)

    return paneView(kitOf(table), save, options, tab, actions, columns, nowMs(), visitor)
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE_ID && e.origin.kind !== 'unload') isOpen = false

    return next(e)
  }).catch(($, e, next) => next(e))
}

/** The element table of whichever surface draws, narrowed to what this mod uses. */
function kitOf(table: Elements[RenderSurface]): Kit {
  return { Box: table.Box, Text: table.Text, Button: table.Button }
}
