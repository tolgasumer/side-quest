import { readFile, stat } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'

import { Plugin } from '@opencode/plugin'

import { actionOf } from '../../plugins/vibe-guild/hooks/guild/actions'
import { cardText, footerLine, repoNameOf } from '../../plugins/vibe-guild/hooks/guild/card'
import { CLASS_ORDER, leanOf } from '../../plugins/vibe-guild/hooks/guild/classes'
import {
  applyTurn,
  chooseClass,
  discardCharm,
  equipCharm,
  heroPowerOf,
} from '../../plugins/vibe-guild/hooks/guild/engine'
import { charmEffectText } from '../../plugins/vibe-guild/hooks/guild/loot'
import {
  defaultSave,
  isFutureSave,
  isLevelReady,
  mergeSaves,
  normalizeSave,
} from '../../plugins/vibe-guild/hooks/guild/save'
import { optionsOf } from '../../plugins/vibe-guild/hooks/guild/settings'
import { encodePostcard, postcardOf, shareUrlOf } from '../../plugins/vibe-guild/hooks/guild/postcard'
import { SHARE_BASE } from '../../plugins/vibe-guild/hooks/guild/constants'
import type { Action, Battle, Charm, ClassName, GuildSave, ToolEvent } from '../../plugins/vibe-guild/hooks/guild/types'
import { VibeGuildRpc, type BattleView, type CharmView, type GuildCard, type GuildState } from './rpc'

const SAVE_KEY = 'save'
const MAX_READ = 2 * 1024 * 1024

type Envelope = { revision: number; save: unknown }

const recordOf = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}

const stringOf = (value: unknown): string => (typeof value === 'string' ? value : '')

const numberAt = (value: unknown, key: string): number | undefined => {
  const found = recordOf(value)[key]

  return typeof found === 'number' && Number.isFinite(found) ? found : undefined
}

const envelopeOf = (value: unknown): Envelope | null => {
  const record = recordOf(value)
  const revision = numberAt(record, 'revision')

  if (!('save' in record) || revision === undefined) return null

  return { revision, save: record.save }
}

const removedLinesFromPatch = (patch: string): number => {
  let removed = 0

  for (const line of patch.split('\n')) {
    if (line.startsWith('-') && !line.startsWith('---')) removed += 1
  }

  return removed
}

const SHELL_TOOLS = new Set(['bash', 'shell'])
const PATCH_TOOLS = new Set(['patch', 'apply_patch'])
const MULTI_EDIT_TOOLS = new Set(['multiedit', 'multi_edit'])

const patchTextOf = (input: Record<string, unknown>): string =>
  stringOf(input.patchText) || stringOf(input.patch) || stringOf(input.diff)

const classNameOf = (value: unknown): ClassName | null => {
  const name = stringOf(value).toLowerCase()

  return CLASS_ORDER.find(className => className.toLowerCase() === name) ?? null
}

const charmView = (charm: Charm | null): CharmView | null =>
  charm === null
    ? null
    : {
        name: charm.name,
        className: charm.className,
        rarity: charm.rarity,
        power: charm.power,
        xp: charm.xp,
        tie: charm.tie,
        luck: charm.luck ?? 0,
        dropChance: charm.dropChance ?? 0,
        effect: charmEffectText(charm),
      }

const battleView = (battle: Battle | null): BattleView | null =>
  battle === null
    ? null
    : {
        won: battle.won,
        heroClass: battle.heroClass,
        line: battle.line,
        xp: battle.xp,
        rivalClass: battle.rival.className,
        rivalPower: battle.rivalPower,
        elite: battle.rival.elite,
        reels: [...battle.reels],
        reelBonus: battle.reelBonus,
        hitChance: battle.hitChance,
      }

export default Plugin.define({
  id: 'vibe-guild',
  async setup(ctx) {
    const options = optionsOf(ctx.options)
    const projectRoot = ctx.location.project.canonical || ctx.location.directory
    const now = () => Date.now()

    const prior = new Map<string, string>()
    const patchRemoved = new Map<string, number>()

    let save: GuildSave | null = null
    let revision = 0
    let isBlocked = false
    let isDirty = false
    let turnActions: Action[] = []
    let lastBattle: Battle | null = null
    let pendingDrop: Charm | null = null
    let pendingLean: ClassName | null = null
    let emitRpc: ((name: 'changed', data: Record<string, unknown>) => Promise<void>) | null = null
    let queue: Promise<void> = Promise.resolve()

    const readOld = async (path: string): Promise<string> => {
      const absolute = isAbsolute(path) ? path : resolve(projectRoot, path)

      try {
        const info = await stat(absolute)

        if (!info.isFile() || info.size > MAX_READ) return ''

        return await readFile(absolute, 'utf8')
      } catch {
        return ''
      }
    }

    type Stored = { save: GuildSave; revision: number; exists: boolean }

    const readStored = async (): Promise<Stored | null> => {
      let raw: unknown

      try {
        raw = await ctx.storage.get(SAVE_KEY)
      } catch {
        return null
      }

      const envelope = envelopeOf(raw)
      const stored = envelope === null ? raw : envelope.save

      if (isFutureSave(stored)) {
        isBlocked = true

        return null
      }

      return {
        save: normalizeSave(stored, now()),
        revision: envelope?.revision ?? 0,
        exists: raw !== undefined && raw !== null,
      }
    }

    const persist = (): Promise<void> => {
      const run = queue.then(async () => {
        if (save === null || isBlocked || !isDirty) return

        const stored = await readStored()

        if (stored === null) return

        const merged = mergeSaves(save, stored.save)
        const nextRevision = Math.max(revision, stored.revision) + 1

        await ctx.storage.set(SAVE_KEY, { revision: nextRevision, save: merged })

        save = merged
        revision = nextRevision
        isDirty = false
      })

      queue = run.catch(() => undefined)

      return run
    }

    const load = async (): Promise<void> => {
      let raw: unknown

      try {
        raw = await ctx.storage.get(SAVE_KEY)
      } catch {
        save = defaultSave(now())
        return
      }

      const envelope = envelopeOf(raw)
      const stored = envelope === null ? raw : envelope.save

      if (isFutureSave(stored)) {
        isBlocked = true
        save = defaultSave(now())

        return
      }

      save = normalizeSave(stored, now())
      revision = envelope?.revision ?? 0
    }

    const sync = async (): Promise<void> => {
      if (save === null || isBlocked) return

      const stored = await readStored()

      if (stored === null || stored.revision <= revision) return

      save = mergeSaves(save, stored.save)
      revision = stored.revision
    }

    const stateOf = (): GuildState => {
      const current = save ?? defaultSave(now())
      const hero = current.hero

      return {
        hero: {
          className: hero.className,
          power: heroPowerOf(current),
          level: hero.level,
          xp: hero.xp,
          threshold: hero.threshold,
          wins: hero.wins,
          losses: hero.losses,
        },
        charm: charmView(hero.charm),
        drop: charmView(pendingDrop),
        lastBattle: battleView(lastBattle),
        levelReady: isLevelReady(current),
        options: { keeperName: options.keeperName, glyphs: options.glyphs },
      }
    }

    const cardOf = (): GuildCard => {
      const current = save ?? defaultSave(now())
      const repo = repoNameOf(projectRoot)
      const postcard = postcardOf(current, options, repo)
      const code = encodePostcard(postcard)

      return {
        card: cardText(current, options, repo),
        footer: footerLine(current, options, repo),
        link: shareUrlOf(code, SHARE_BASE),
        code,
      }
    }

    const after = async (event: {
      tool: string
      input: unknown
      id: string
      status: 'completed' | 'error'
      result?: { metadata?: Record<string, unknown> }
    }): Promise<void> => {
      const tool = event.tool.toLowerCase()
      const input = recordOf(event.input)
      const key = String(event.id)
      const exit = event.status === 'error' ? 1 : (numberAt(event.result?.metadata, 'exitCode') ?? 0)
      const failed = event.status === 'error' || exit !== 0
      let next: ToolEvent | null = null

      if (SHELL_TOOLS.has(tool)) {
        next = {
          tool: 'Bash',
          command: stringOf(input.command),
          filePath: '',
          oldText: '',
          newText: '',
          edits: [],
          isError: failed,
          at: now(),
        }
      } else if (tool === 'edit' && !failed) {
        next = {
          tool: 'Edit',
          command: '',
          filePath: stringOf(input.path),
          oldText: stringOf(input.oldString),
          newText: stringOf(input.newString),
          edits: [],
          isError: false,
          at: now(),
        }
      } else if (tool === 'write' && !failed) {
        next = {
          tool: 'Write',
          command: '',
          filePath: stringOf(input.path),
          oldText: prior.get(key) ?? '',
          newText: stringOf(input.content),
          edits: [],
          isError: false,
          at: now(),
        }
      } else if (PATCH_TOOLS.has(tool) && !failed) {
        const removed = patchRemoved.get(key) ?? removedLinesFromPatch(patchTextOf(input))
        const oldText = removed === 0 ? '' : Array.from({ length: removed }, () => 'x').join('\n')

        next = {
          tool: 'Edit',
          command: '',
          filePath: '',
          oldText,
          newText: '',
          edits: [],
          isError: false,
          at: now(),
        }
      } else if (MULTI_EDIT_TOOLS.has(tool) && !failed) {
        const edits = Array.isArray(input.edits)
          ? input.edits.map(entry => {
              const edit = recordOf(entry)

              return { old: stringOf(edit.oldString), next: stringOf(edit.newString) }
            })
          : []

        next = {
          tool: 'MultiEdit',
          command: '',
          filePath: '',
          oldText: '',
          newText: '',
          edits,
          isError: false,
          at: now(),
        }
      }

      prior.delete(key)
      patchRemoved.delete(key)

      if (next === null) return

      const action = actionOf(next, options, key)

      if (action === null || action.kind === 'bash') return

      turnActions.push(action)
    }

    const applyIdle = async (): Promise<void> => {
      await sync()

      if (save === null) return

      const current = save

      if (pendingDrop === null && !isLevelReady(current) && turnActions.length > 0) {
        const actions = turnActions
        turnActions = []
        const lean = leanOf(actions)
        const seed = actions.at(-1)?.seed ?? `idle:${now()}`
        const outcome = applyTurn(current, actions, seed, now())

        if (outcome !== null) {
          save = outcome.save
          lastBattle = outcome.battle
          pendingDrop = outcome.drop
          pendingLean = lean
          isDirty = true
        }
      } else {
        turnActions = []
      }

      if (!isDirty) return

      await persist()
      await emitRpc?.('changed', {})
    }

    await load()

    const rpc = await ctx.rpc.register(VibeGuildRpc, {
      getState: async () => {
        await sync()

        return stateOf()
      },
      choose: async input => {
        const className = classNameOf(recordOf(input).className)
        const current = save ?? defaultSave(now())

        if (className !== null && isLevelReady(current)) {
          save = chooseClass(current, className, pendingLean, now())
          pendingLean = null
          isDirty = true
          await persist()
          await emitRpc?.('changed', {})
        }

        return {}
      },
      equip: async () => {
        const current = save ?? defaultSave(now())

        if (pendingDrop !== null) {
          save = equipCharm(current, pendingDrop, now())
          pendingDrop = null
          isDirty = true
          await persist()
          await emitRpc?.('changed', {})
        }

        return {}
      },
      discard: async () => {
        const current = save ?? defaultSave(now())

        if (pendingDrop !== null) {
          save = discardCharm(current, now())
          pendingDrop = null
          isDirty = true
          await persist()
          await emitRpc?.('changed', {})
        }

        return {}
      },
      card: async () => {
        await sync()

        return cardOf()
      },
    })

    emitRpc = (name, data) => rpc.events.emit(name, data as never)

    await ctx.tool.hook('execute.before', async event => {
      const tool = event.tool.toLowerCase()
      const input = recordOf(event.input)
      const key = String(event.id)

      if (tool === 'write') {
        prior.set(key, await readOld(stringOf(input.path)))
      } else if (PATCH_TOOLS.has(tool)) {
        patchRemoved.set(key, removedLinesFromPatch(patchTextOf(input)))
      }
    })

    await ctx.tool.hook('execute.after', async event => {
      if (event.status === 'completed') {
        await after({
          tool: event.tool,
          input: event.input,
          id: String(event.id),
          status: 'completed',
          result: event.result as { metadata?: Record<string, unknown> },
        })
      } else {
        await after({
          tool: event.tool,
          input: event.input,
          id: String(event.id),
          status: 'error',
        })
      }
    })

    const controller = new AbortController()

    void (async () => {
      try {
        for await (const _event of ctx.event.subscribe({ types: ['session.idle'], signal: controller.signal })) {
          await applyIdle().catch(() => undefined)
        }
      } catch {
        // The session closing is not an error the game needs to report.
      }
    })()

    return async () => {
      controller.abort()
      await rpc.dispose()
    }
  },
})
