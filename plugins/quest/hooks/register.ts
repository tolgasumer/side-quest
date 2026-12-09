import type { CommandSpec, Elements, On, PaneOpenArgs, PluginOptions, RenderSurface } from 'claude-code'

import { actionOf } from './quest/actions'
import { cardText, footerLine } from './quest/card'
import { PANE_ID, SAVE_KEY } from './quest/constants'
import { applyAction, equipItem } from './quest/engine'
import { defaultSave, normalizeSave } from './quest/save'
import { optionsOf, type Options } from './quest/settings'
import { bandView, paneView, widgetView, type Kit, type PaneActions } from './quest/sheet'
import type { Action, Save, Slot, Tab, ToolEvent } from './quest/types'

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

/** The tool call as this mod reads it. The engine's event is a union this narrows by hand. */
function toolEventOf(eventRaw: unknown, resultRaw: unknown): ToolEvent | null {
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
    oldText: textOf(event.old_string),
    newText: textOf(event.new_string) || textOf(event.content),
    edits,
    isError: answer.isError === true || answer.deny !== undefined,
    at: nowMs(),
  }
}

const SLOT_WORDS: Record<string, Slot> = {
  hand: 'hand',
  hands: 'hand',
  main: 'hand',
  'main-hand': 'hand',
  weapon: 'hand',
  armor: 'armor',
  armour: 'armor',
  shield: 'armor',
  body: 'armor',
  trinket: 'trinket',
  charm: 'trinket',
  amulet: 'trinket',
  pet: 'pet',
  companion: 'pet',
}

const TAB_WORDS: Record<string, Tab> = {
  hero: 'hero',
  sheet: 'hero',
  character: 'hero',
  inv: 'inventory',
  inventory: 'inventory',
  items: 'inventory',
  log: 'log',
  loot: 'log',
}

/**
 * Registers the game: the save, the XP and loot engine, the band, the
 * character pane, the spinner suffix and four commands.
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
  let version = 0
  let isDirty = false
  let isOpen = false
  let tab: Tab = 'hero'
  let isAutoOpenTried = false
  let hasPlayed = false

  function draw(): void {
    engine?.invalidate()
  }

  async function flush(): Promise<void> {
    const bound = engine
    const snapshot = save

    if (bound === null || snapshot === null || !isDirty) return

    try {
      const first = await bound.storeWrite(SAVE_KEY, snapshot, version)

      if (first.isSet) {
        version = first.version
        if (save === snapshot) isDirty = false

        return
      }

      const read = await bound.storeRead(SAVE_KEY)

      version = read.version

      const second = await bound.storeWrite(SAVE_KEY, snapshot, version)

      if (second.isSet) {
        version = second.version
        if (save === snapshot) isDirty = false
      }
    } catch {
      // The save stays dirty, so the next flush tries again.
    }
  }

  async function load(): Promise<void> {
    const bound = engine

    if (bound === null) return

    const read = await bound.storeRead(SAVE_KEY)

    version = read.version
    save = normalizeSave(read.value, nowMs(), options.heroName)
  }

  function ensureSave(): Save {
    if (save === null) save = defaultSave(nowMs(), options.heroName)

    return save
  }

  async function openPane(isFocused: boolean): Promise<void> {
    const bound = engine

    if (bound === null) return

    const pane: PaneOpenArgs = {
      id: PANE_ID,
      title: 'Claude Quest',
      ...(isFocused && { focus: true as const }),
    }

    await bound.openPane(pane).catch(() => undefined)

    isOpen = true
  }

  function applyAndDraw(action: Action): void {
    const current = ensureSave()
    const outcome = applyAction(current, action)

    save = outcome.save
    isDirty = true
    hasPlayed = true

    if (outcome.isLevelUp) {
      engine?.log(`Claude Quest — level ${outcome.save.hero.level}, ${outcome.notes.at(-1) ?? 'a new height'}`)
    }

    if (outcome.isLegendary) engine?.toast('Claude Quest — a legendary drop! Open /quest', TOAST_MS)

    if (outcome.notes.some(line => line.startsWith('Retreat'))) {
      engine?.toast('Claude Quest — you retreated. Half health back, streak lost', TOAST_MS)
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

  function reloadForNewSession(): void {
    isAutoOpenTried = false
    void load().then(draw).catch(() => undefined)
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

    await Promise.all([
      engine
        .registerCommand({
          name: 'quest',
          description: 'Open the Claude Quest character sheet',
          argumentHint: '[hero|inv|log]',
          immediate: true,
        })
        .catch(() => undefined),
      engine
        .registerCommand({
          name: 'inv',
          description: 'Show the Claude Quest inventory',
          immediate: true,
        })
        .catch(() => undefined),
      engine
        .registerCommand({
          name: 'equip',
          description: 'Equip a Claude Quest item by slot',
          argumentHint: '<hand|armor|trinket|pet> <name|#n|none>',
          immediate: true,
        })
        .catch(() => undefined),
      engine
        .registerCommand({
          name: 'card',
          description: 'Print a shareable Claude Quest hero card',
          argumentHint: '[--footer]',
          immediate: true,
        })
        .catch(() => undefined),
    ])

    await load()

    return next(e)
  })

  on('classic.SessionStart', { source: ['clear', 'resume', 'fork'] }, ($, e, next) => {
    reloadForNewSession()

    return next(e)
  }).catch(($, e, next) => next(e))

  // ------------------------------------------------------------------- play

  on('tool.call', async ($, e, next) => {
    const result = await next(e)

    try {
      const event = toolEventOf(e, result)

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

    try {
      if (e.reason === 'answer' && !hasPlayed && save !== null) {
        applyAndDraw({
          kind: 'turn',
          tool: 'turn',
          lines: 0,
          isNight: false,
          at: nowMs(),
          seed: `turn:${save.hero.level}:${save.hero.xp}:${nowMs()}`,
        })
      }
    } catch {
      // A turn that ends oddly is still a turn that ended.
    }

    hasPlayed = false
    await flush().catch(() => undefined)

    return result
  })

  on('session.end', async ($, e, next) => {
    await flush().catch(() => undefined)

    return next(e)
  })

  // --------------------------------------------------------------- commands

  on('command.run', { command: 'quest' }, async ($, e, next) => {
    const choice = TAB_WORDS[e.args.trim().toLowerCase().split(/\s+/)[0] ?? '']

    if (choice !== undefined) tab = choice

    await openPane(true)

    return {}
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  on('command.run', { command: 'inv' }, async ($, e, next) => {
    tab = 'inventory'

    await openPane(true)

    return {}
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  on('command.run', { command: 'equip' }, async ($, e, next) => {
    const words = e.args.trim().split(/\s+/)
    const slot = SLOT_WORDS[(words[0] ?? '').toLowerCase()]
    const query = words.slice(1).join(' ').trim()
    const current = ensureSave()

    if (slot === undefined || (query === '' && words.length < 2)) {
      engine?.log('Claude Quest — /equip <hand|armor|trinket|pet> <name|#n|none>')

      return {}
    }

    const outcome = equipItem(current, slot, query === '' ? 'none' : query)

    save = outcome.save
    isDirty = true
    engine?.log(`Claude Quest — ${outcome.message}`)
    draw()

    return {}
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  on('command.run', { command: 'card' }, async ($, e, next) => {
    const current = ensureSave()
    const wantsFooter = e.args.trim().toLowerCase() === '--footer'

    return { text: wantsFooter ? footerLine(current, options) : cardText(current, options) }
  }).catch(($, e, next) => (next.called ? next(e) : {}))

  // ------------------------------------------------------------------ draw

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (save === null || e.props.hasSurvey || e.props.isCollapsed) return next(e)

    autoOpenIfWide(e)

    const theirs = await next(e)

    return bandView(kitOf($.ui.resolve(e)), save, options, Math.max(8, wholeOf(e.props.bodyColumns)), theirs)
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
      equip: (slot, itemId) => {
        const outcome = equipItem(ensureSave(), slot, itemId)

        save = outcome.save
        isDirty = true
        engine?.log(`Claude Quest — ${outcome.message}`)
        draw()
      },
      unequip: slot => {
        const outcome = equipItem(ensureSave(), slot, 'none')

        save = outcome.save
        isDirty = true
        draw()
      },
    }

    if (e.props.placement === 'widget') return widgetView(kitOf(table), save, options)

    return paneView(kitOf(table), save, options, tab, actions, columns, nowMs())
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    if (save === null || save.encounter === null) return next(e)

    const mark = options.glyphs === 'ascii' ? '!' : '⚔'

    return next({
      ...e,
      props: { ...e.props, suffix: ` · ${mark} ${save.encounter.foe} ${save.encounter.hp}/${save.encounter.maxHp}` },
    })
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
