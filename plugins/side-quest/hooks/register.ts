import type { CommandSpec, Elements, On, PaneOpenArgs, PluginOptions, RenderSurface } from 'claude-code'

import { actionOf } from './pets/actions'
import { cardText, footerLine, repoNameOf } from './pets/card'
import { PANE_ID, SAVE_KEY, SHARE_BASE } from './pets/constants'
import { duelCodeOf, duelIntroText, resolveDuel } from './pets/duel'
import {
  applyTurn,
  canEvolve,
  changeSpecies,
  equipCharm,
  evolvePet,
  fuseCharm,
  namePet,
  queueWorkTurn,
  redrawCharm,
  resolveQueuedTurn,
  trainOffline,
} from './pets/engine'
import { fuseValueOf } from './pets/loot'
import { canChangeSpecies, cleanPetName, evolveBonusPercentOf, petNameOf, speciesOf } from './pets/pet'
import { greetingOf, offlineGreetingOf } from './pets/moments'
import { encodePostcard, postcardOf, shareUrlOf } from './pets/postcard'
import { defaultSave, isFutureSave, mergeSaves, normalizeSave } from './pets/save'
import { optionsOf, type Options } from './pets/settings'
import { bandView, paneView, widgetView, type PetActions, type Kit } from './pets/sheet'
import type { Action, PetSave, Strike, ToolEvent } from './pets/types'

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

/** Side Quest: one pet, one charm, one boss, and one work-driven reel pull. */
export function register(on: On, raw: PluginOptions): void {
  const options: Options = optionsOf(raw)
  let engine: Engine | null = null
  let save: PetSave | null = null
  let greeting: string | null = null
  let version = 0
  let isDirty = false
  let isOpen = false
  let isAutoOpenTried = false
  let sessionCwd = 'session'
  let sessionRoot = ''
  let turnActions: Action[] = []
  let lastStrike: Strike | null = null
  let flushQueue: Promise<void> = Promise.resolve()
  let isStoreUnreadable = false
  let isFutureBlocked = false

  function draw(): void {
    engine?.invalidate()
  }

  function persist(): void {
    void flush().catch(() => undefined)
  }

  function resetTransient(): void {
    turnActions = []
    lastStrike = null
  }

  function ensureSave(): PetSave {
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
          const current = save ?? target
          const empty = read.value === undefined || read.value === null
          value = empty ? current : mergeSaves(normalizeSave(read.value, nowMs()), current)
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
        // Only merge with a real stored save; an empty slot has nothing to add.
        save = read.value === undefined || read.value === null
          ? (save ?? target)
          : mergeSaves(save ?? target, normalizeSave(read.value, nowMs()))
        isDirty = true
        draw()
        persist()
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
      greeting = null
      isDirty = false

      return
    }

    isStoreUnreadable = false
    version = read.version

    if (isFutureSave(read.value)) {
      isFutureBlocked = true
      save = defaultSave(nowMs())
      greeting = null
      isDirty = false

      try {
        bound.log('Side Quest - save is from a newer version; playing without saving')
      } catch {
        // A log line is a nicety.
      }

      return
    }

    isFutureBlocked = false
    const now = nowMs()
    const loaded = normalizeSave(read.value, now)
    const baseGreeting = greetingOf(loaded, now)
    const offline = trainOffline(loaded, now)
    save = offline.save
    greeting = offline.xp > 0
      ? offlineGreetingOf(petNameOf(save.pet), offline.xp, offline.hours, offline.stage)
      : baseGreeting
    isDirty = offline.xp > 0
  }

  function catchUpOffline(current: PetSave): PetSave {
    const offline = trainOffline(current, nowMs())

    if (offline.xp === 0) return current

    save = offline.save
    greeting = offlineGreetingOf(petNameOf(save.pet), offline.xp, offline.hours, offline.stage)
    isDirty = true
    draw()

    return save
  }

  function settleCharm(next: PetSave): PetSave {
    const settled = resolveQueuedTurn(next, nowMs())

    if (settled.outcome !== null) {
      lastStrike = settled.outcome.strike
      greeting = null
    }

    return settled.save
  }

  async function openPane(isFocused: boolean): Promise<void> {
    const bound = engine

    if (bound === null) return

    await bound.openPane({
      id: PANE_ID,
      title: 'Side Quest',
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

  function toast(text: string): void {
    engine?.toast(`Side Quest - ${text}`)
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
          name: 'pets',
          description: 'Open the Side Quest pane',
          argumentHint: '[equip|fuse|redraw|evolve|pet|name|duel]',
          immediate: true,
        })
        .catch(() => undefined),
      engine
        .registerCommand({
          name: 'card',
          description: 'Print a shareable Side Quest card',
          argumentHint: '[--footer|--link]',
          immediate: true,
        })
        .catch(() => undefined),
    ])

    await load()
    if (isDirty) await flush().catch(() => undefined)
    // Redraw once the saved pet is in memory so a fast session start still
    // paints the band above the prompt.
    draw()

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
    if (isDirty) await flush().catch(() => undefined)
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

    const current = catchUpOffline(ensureSave())
    const seed = textOf(rawOf(e).turnId) || turnActions.at(-1)?.seed || 'turn'

    if (current.pendingCharm !== null && turnActions.length > 0) {
      const queued = queueWorkTurn(current, turnActions, seed, nowMs())

      if (queued !== current) {
        save = queued
        isDirty = true
        draw()
        persist()
      }
    } else if (current.pendingCharm === null && turnActions.length > 0) {
      const outcome = applyTurn(current, turnActions, seed, nowMs())

      if (outcome !== null) {
        save = outcome.save
        lastStrike = outcome.strike
        greeting = null
        isDirty = true
        draw()
        persist()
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

  on('command.run', { command: 'pets' }, async ($, e, next) => {
    const words = textOf(e.args).trim().split(/\s+/).filter((word: string) => word !== '')
    const verb = (words[0] ?? '').toLowerCase()
    const current = ensureSave()

    if (verb === 'duel') {
      const code = words.slice(1).join(' ').trim()

      if (code === '') {
        const own = duelCodeOf(current)

        return { text: duelIntroText(own, petNameOf(current.pet)) }
      }

      const resolved = resolveDuel(current, code, nowMs())

      return { text: resolved === null ? 'That duel code is not valid.' : `${resolved.text}\n${resolved.link}` }
    }

    if (verb === 'equip') {
      if (current.pendingCharm === null) {
        toast(`no charm is waiting`)
      } else {
        save = settleCharm(equipCharm(current, current.pendingCharm, nowMs()))
        isDirty = true
        draw()
        persist()
        toast(`charm equipped`)
      }

      return {}
    }

    if (verb === 'fuse') {
      if (current.pendingCharm === null) {
        toast(`no charm is waiting`)
      } else {
        const drop = current.pendingCharm

        save = settleCharm(fuseCharm(current, nowMs()))
        isDirty = true
        draw()
        persist()
        toast(`charm fused · +${fuseValueOf(drop)} power`)
      }

      return {}
    }

    if (verb === 'redraw') {
      if (current.pendingCharm === null) {
        toast(`no charm is waiting`)
      } else if (current.pendingCharm.redrawn === true) {
        toast(`this charm was already redrawn`)
      } else {
        const redrawn = redrawCharm(current, `redraw:${current.pendingCharm.id}`, nowMs())

        if (redrawn !== current) {
          save = redrawn
          isDirty = true
          draw()
          persist()
          toast(`new charm drawn · same rarity, one redraw per drop`)
        }
      }

      return {}
    }

    if (verb === 'evolve') {
      if (current.pendingCharm !== null) {
        toast(`equip or fuse the waiting charm first`)
      } else if (!canEvolve(current)) {
        toast(`you can Evolve at Elder Lv.15`)
      } else {
        save = evolvePet(current, nowMs())
        isDirty = true
        draw()
        persist()
        toast(`★ evolved · back to Lv.1 Baby · star ${save.pet.evolutions} · +${evolveBonusPercentOf(save.pet.evolutions)}% damage`)
      }

      return {}
    }

    if (verb === 'pet') {
      const species = speciesOf((words[1] ?? '').toLowerCase())

      if (species === null) {
        toast(`pick Cat, Fox or Owl`)
      } else if (!canChangeSpecies(current)) {
        toast(`the look is set once work begins`)
      } else {
        save = changeSpecies(current, species, nowMs())
        isDirty = true
        draw()
        persist()
        toast(`${species} chosen`)
      }

      return {}
    }

    if (verb === 'name') {
      const name = cleanPetName(words.slice(1).join(' '))

      if (name === '') {
        toast(`name your pet: /pets name <name>`)
      } else {
        save = namePet(current, name, nowMs())
        isDirty = true
        draw()
        persist()
        toast(`now called ${name}`)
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
    const words = textOf(e.args).trim().toLowerCase().split(/\s+/)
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
      greeting,
      lastStrike,
      save.pendingCharm,
      Math.max(8, wholeOf(e.props.bodyColumns)),
    )
  })

  on('ui.render', { component: 'Pane' }, async ($, e, next) => {
    if (e.requestId !== PANE_ID || save === null) return next(e)

    const table = $.ui.resolve(e)
    const columns = Math.max(24, wholeOf(e.props.bodyColumns) - 1)
    const actions: PetActions = {
      equip: () => {
        const current = ensureSave()

        if (current.pendingCharm === null) return

        save = settleCharm(equipCharm(current, current.pendingCharm, nowMs()))
        isDirty = true
        draw()
        persist()
      },
      fuse: () => {
        const current = ensureSave()

        if (current.pendingCharm === null) return

        save = settleCharm(fuseCharm(current, nowMs()))
        isDirty = true
        draw()
        persist()
      },
      redraw: () => {
        const current = ensureSave()

        if (current.pendingCharm === null || current.pendingCharm.redrawn === true) return

        const redrawn = redrawCharm(current, `redraw:${current.pendingCharm.id}`, nowMs())

        if (redrawn === current) return

        save = redrawn
        isDirty = true
        draw()
        persist()
      },
      evolve: () => {
        const current = ensureSave()

        if (!canEvolve(current)) return

        save = evolvePet(current, nowMs())
        isDirty = true
        draw()
        persist()
      },
      pet: species => {
        const current = ensureSave()

        if (species === current.pet.species || !canChangeSpecies(current)) return

        save = changeSpecies(current, species, nowMs())
        isDirty = true
        draw()
        persist()
      },
    }

    if (e.props.placement === 'widget') return widgetView(kitOf(table), save, options)

    return paneView(kitOf(table), save, options, actions, columns, greeting, save.pendingCharm, lastStrike)
  })

  on('ui.close', async ($, e, next) => {
    if (e.id === PANE_ID && e.origin.kind !== 'unload') isOpen = false

    return next(e)
  }).catch(($, e, next) => next(e))
}

function kitOf(table: Elements[RenderSurface]): Kit {
  return { Box: table.Box, Text: table.Text, Button: table.Button }
}
