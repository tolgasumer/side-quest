import type { CommandSpec, Elements, On, PaneOpenArgs, PluginOptions, RenderSurface } from 'claude-code'

import { actionOf } from './guild/actions'
import { cardText, footerLine, repoNameOf } from './guild/card'
import { CLASS_ORDER, leanOf } from './guild/classes'
import { PANE_ID, SAVE_KEY, SHARE_BASE } from './guild/constants'
import { applyTurn, chooseClass, discardCharm, equipCharm } from './guild/engine'
import {
  defaultSave,
  isFutureSave,
  isLevelReady,
  mergeSaves,
  normalizeSave,
} from './guild/save'
import { optionsOf, type Options } from './guild/settings'
import { encodePostcard, postcardOf, shareUrlOf } from './guild/postcard'
import { bandView, paneView, widgetView, type GuildActions, type Kit } from './guild/sheet'
import type { Action, Battle, Charm, ClassName, GuildSave, ToolEvent } from './guild/types'

const AUTO_OPEN_COLUMNS = 144
const TOAST_MS = 6000

const nowMs = (): number => Date.now()

type Engine = {
  storeRead: (key: string) => Promise<{ value: unknown; version: number }>
  storeWrite: (key: string, value: unknown, ifVersion: number) => Promise<{ isSet: boolean; version: number }>
  registerCommand: (spec: CommandSpec) => Promise<unknown>
  openPane: (pane: PaneOpenArgs) => Promise<unknown>
  invalidate: () => void
  log: (text: string) => void
  toast: (text: string) => void
}

const wholeOf = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '')

type Raw = Record<string, unknown>

const rawOf = (value: unknown): Raw =>
  typeof value === 'object' && value !== null ? (value as Raw) : ({} as Raw)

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

/** Vibe Guild: one class, one charm, one autonomous battle per meaningful turn. */
export function register(on: On, raw: PluginOptions): void {
  const options: Options = optionsOf(raw)
  let engine: Engine | null = null
  let save: GuildSave | null = null
  let version = 0
  let isDirty = false
  let isOpen = false
  let isAutoOpenTried = false
  let sessionCwd = 'session'
  let sessionRoot = ''
  let turnActions: Action[] = []
  let lastBattle: Battle | null = null
  let pendingDrop: Charm | null = null
  let pendingLean: ClassName | null = null
  let flushQueue: Promise<void> = Promise.resolve()
  let isStoreUnreadable = false
  let isFutureBlocked = false

  function draw(): void {
    engine?.invalidate()
  }

  function resetTransient(): void {
    turnActions = []
    lastBattle = null
    pendingDrop = null
    pendingLean = null
  }

  function ensureSave(): GuildSave {
    if (save === null) save = defaultSave(nowMs())

    return save
  }

  function flush(): Promise<void> {
    const run = flushQueue.then(flushOnce)

    flushQueue = run.catch(() => undefined)

    return run
  }

  async function flushOnce(): Promise<void> {
    const bound = engine

    if (bound === null || isFutureBlocked) return

    for (let attempt = 0; attempt < 4; attempt += 1) {
      const target = save

      if (target === null || !isDirty) return

      try {
        let value = target

        if (isStoreUnreadable) {
          const read = await bound.storeRead(SAVE_KEY)

          if (isFutureSave(read.value)) {
            isFutureBlocked = true
            isDirty = false

            return
          }

          version = read.version
          isStoreUnreadable = false
          value = mergeSaves(normalizeSave(read.value, nowMs()), target)
          save = value
          draw()
        }

        const written = await bound.storeWrite(SAVE_KEY, value, version)

        if (written.isSet) {
          version = written.version
          if (save === target || save === value) isDirty = false

          return
        }

        const read = await bound.storeRead(SAVE_KEY)

        if (isFutureSave(read.value)) {
          isFutureBlocked = true
          isDirty = false

          return
        }

        version = read.version
        save = mergeSaves(save ?? target, normalizeSave(read.value, nowMs()))
        isDirty = true
        draw()
      } catch {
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
      isStoreUnreadable = true
      save = defaultSave(nowMs())
      isDirty = false

      return
    }

    isStoreUnreadable = false
    version = read.version

    if (isFutureSave(read.value)) {
      isFutureBlocked = true
      save = defaultSave(nowMs())
      isDirty = false

      try {
        bound.log('Vibe Guild - save is from a newer version; playing without saving')
      } catch {
        // A log line is a nicety.
      }

      return
    }

    isFutureBlocked = false
    save = normalizeSave(read.value, nowMs())
    isDirty = false
  }

  async function openPane(isFocused: boolean): Promise<void> {
    const bound = engine

    if (bound === null) return

    await bound.openPane({
      id: PANE_ID,
      title: 'Vibe Guild',
      ...(isFocused && { focus: true as const }),
    }).catch(() => undefined)

    isOpen = true
  }

  function autoOpenIfWide(event: { props: Record<string, unknown> }): void {
    if (options.panel !== 'auto' || isOpen || isAutoOpenTried || save === null) return
    if (event.props.isFullscreen !== true) return
    if (wholeOf(event.props.bodyColumns) < AUTO_OPEN_COLUMNS) return

    isAutoOpenTried = true
    void openPane(false)
  }

  function classChoiceOf(word: string): ClassName | null {
    if (word === '') return null

    const byName = CLASS_ORDER.find(className => className.toLowerCase() === word.toLowerCase())

    if (byName !== undefined) return byName

    const index = Number(word)

    if (!Number.isInteger(index) || index < 1 || index > CLASS_ORDER.length) return null

    return CLASS_ORDER[index - 1] ?? null
  }

  function toast(text: string): void {
    engine?.toast(`Vibe Guild - ${text}`)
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
    resetTransient()

    await Promise.all([
      engine
        .registerCommand({
          name: 'guild',
          description: 'Open the Vibe Guild pane',
          argumentHint: '[choose|equip|discard]',
          immediate: true,
        })
        .catch(() => undefined),
      engine
        .registerCommand({
          name: 'card',
          description: 'Print a shareable Vibe Guild card',
          argumentHint: '[--footer]',
          immediate: true,
        })
        .catch(() => undefined),
    ])

    await load()

    return next(e)
  })

  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, async ($, e, next) => {
    isAutoOpenTried = false
    resetTransient()

    try {
      const cwd = await $.session.cwd()

      if (cwd !== '') sessionCwd = cwd

      sessionRoot = await $.session.root().catch(() => sessionCwd)
    } catch {
      // Keep the last known directory.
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

        if (action !== null) {
          turnActions.push(action)
          draw()
        }
      }
    } catch {
      // A shape this build does not send must never break the tool it watched.
    }

    return result
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)

    const current = ensureSave()
    const seed = textOf(rawOf(e).turnId) || turnActions.at(-1)?.seed || 'turn'

    if (pendingDrop === null && !isLevelReady(current) && turnActions.length > 0) {
      const lean = leanOf(turnActions)
      const outcome = applyTurn(current, turnActions, seed, nowMs())

      if (outcome !== null) {
        save = outcome.save
        lastBattle = outcome.battle
        pendingDrop = outcome.drop
        pendingLean = lean
        isDirty = true
        draw()
      }
    }

    turnActions = []
    await flush().catch(() => undefined)

    return result
  })

  on('session.end', async ($, e, next) => {
    await flush().catch(() => undefined)

    return next(e)
  })

  // --------------------------------------------------------------- commands

  on('command.run', { command: 'guild' }, async ($, e, next) => {
    const words = e.args.trim().split(/\s+/).filter((word: string) => word !== '')
    const verb = (words[0] ?? '').toLowerCase()
    const current = ensureSave()

    if (verb === 'choose') {
      const className = classChoiceOf(words[1] ?? '')

      if (className === null) {
        toast(`pick Warrior, Rogue or Mage`)
      } else if (!isLevelReady(current)) {
        toast(`no level to spend yet`)
      } else {
        save = chooseClass(current, className, pendingLean, nowMs())
        pendingLean = null
        isDirty = true
        draw()
        toast(`${className} chosen`)
      }

      return {}
    }

    if (verb === 'equip') {
      if (pendingDrop === null) {
        toast(`no charm is waiting`)
      } else {
        save = equipCharm(current, pendingDrop, nowMs())
        pendingDrop = null
        isDirty = true
        draw()
        toast(`charm equipped`)
      }

      return {}
    }

    if (verb === 'discard') {
      if (pendingDrop === null) {
        toast(`no charm is waiting`)
      } else {
        save = discardCharm(current, nowMs())
        pendingDrop = null
        isDirty = true
        draw()
        toast(`charm discarded`)
      }

      return {}
    }

    if (options.panel === 'off') {
      toast(`the pane is off; /card still works`)

      return {}
    }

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
      const code = encodePostcard(postcardOf(current, options, repo))

      return { text: shareUrlOf(code, SHARE_BASE) }
    }

    return { text: wantsFooter ? footerLine(current, options, repo) : cardText(current, options, repo) }
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  // ------------------------------------------------------------------ draw

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (save === null || e.props.hasSurvey || e.props.isCollapsed) return next(e)

    autoOpenIfWide(e)

    const theirs = await next(e)

    return bandView(
      kitOf($.ui.resolve(e)),
      save,
      options,
      theirs,
      lastBattle,
      pendingDrop,
      Math.max(8, wholeOf(e.props.bodyColumns)),
    )
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE_ID || save === null) return next(e)

    const table = $.ui.resolve(e)
    const columns = Math.max(24, wholeOf(e.props.bodyColumns) - 1)
    const actions: GuildActions = {
      choose: className => {
        save = chooseClass(ensureSave(), className, pendingLean, nowMs())
        pendingLean = null
        isDirty = true
        draw()
      },
      equip: () => {
        if (pendingDrop === null) return

        save = equipCharm(ensureSave(), pendingDrop, nowMs())
        pendingDrop = null
        isDirty = true
        draw()
      },
      discard: () => {
        if (pendingDrop === null) return

        save = discardCharm(ensureSave(), nowMs())
        pendingDrop = null
        isDirty = true
        draw()
      },
    }

    if (e.props.placement === 'widget') return widgetView(kitOf(table), save, options)

    return paneView(kitOf(table), save, options, actions, columns, pendingDrop, lastBattle)
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE_ID && e.origin.kind !== 'unload') isOpen = false

    return next(e)
  }).catch(($, e, next) => next(e))
}

function kitOf(table: Elements[RenderSurface]): Kit {
  return { Box: table.Box, Text: table.Text, Button: table.Button }
}
