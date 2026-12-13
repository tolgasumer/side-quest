import { readFile, stat } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'

import { Plugin } from '@opencode/plugin'

import { actionOf } from '../../plugins/vibe-pets/hooks/pets/actions'
import { cardText, footerLine, repoNameOf } from '../../plugins/vibe-pets/hooks/pets/card'
import { AFFINITY_LABELS, SPECIES, speciesOf } from '../../plugins/vibe-pets/hooks/pets/catalog'
import { typeCollectionsOf } from '../../plugins/vibe-pets/hooks/pets/collections'
import { HATCH_COST, MAX_STARS, SHARE_BASE } from '../../plugins/vibe-pets/hooks/pets/constants'
import {
  activeOwned,
  applyAction,
  completionOf,
  ensureStarter,
  goalOf,
  renameActive,
  setActive,
} from '../../plugins/vibe-pets/hooks/pets/engine'
import { feedbackOf } from '../../plugins/vibe-pets/hooks/pets/feedback'
import { chooseKeepsake, keepsakeOptionsOf } from '../../plugins/vibe-pets/hooks/pets/keepsake'
import { rankOf } from '../../plugins/vibe-pets/hooks/pets/rank'
import { petNameOf, petTitleOf } from '../../plugins/vibe-pets/hooks/pets/names'
import { decodePostcard, encodePostcard, postcardOf, shareUrlOf } from '../../plugins/vibe-pets/hooks/pets/postcard'
import { stageFlavorOf, stageLabelOf, stageOf } from '../../plugins/vibe-pets/hooks/pets/stage'
import { defaultSave, isFutureSave, mergeSaves, normalizeSave } from '../../plugins/vibe-pets/hooks/pets/save'
import { optionsOf } from '../../plugins/vibe-pets/hooks/pets/settings'
import type { Action, Outcome, Save, ToolEvent } from '../../plugins/vibe-pets/hooks/pets/types'
import type { Postcard } from '../../plugins/vibe-pets/hooks/pets/postcard'
import { VibePetsRpc, type VibePetsCard, type VibePetsState } from './rpc'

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

/** OpenCode v1 calls the shell tool `bash`; v2 calls it `shell`. */
const SHELL_TOOLS = new Set(['bash', 'shell'])
/** v1 patches arrive as `patch`, newer builds may say `apply_patch`. */
const PATCH_TOOLS = new Set(['patch', 'apply_patch'])
const MULTI_EDIT_TOOLS = new Set(['multiedit', 'multi_edit'])

const patchTextOf = (input: Record<string, unknown>): string =>
  stringOf(input.patchText) || stringOf(input.patch) || stringOf(input.diff)

export default Plugin.define({
  id: 'vibe-pets',
  async setup(ctx) {
    const options = optionsOf(ctx.options)
    const projectRoot = ctx.location.project.canonical || ctx.location.directory
    const now = () => Date.now()

    const prior = new Map<string, string>()
    const patchRemoved = new Map<string, number>()

    let save: Save | null = null
    let visitor: Postcard | null = null
    let revision = 0
    let isBlocked = false
    let isDirty = false
    let queue: Promise<void> = Promise.resolve()
    let emitRpc: ((name: 'changed' | 'acted' | 'hatched', data: Record<string, unknown>) => Promise<void>) | null = null

    const readOld = async (path: string): Promise<string> => {
      if (path === '') return ''

      try {
        const absolute = isAbsolute(path) ? path : resolve(projectRoot, path)
        const info = await stat(absolute)

        if (!info.isFile() || info.size > MAX_READ) return ''

        return await readFile(absolute, 'utf8')
      } catch {
        return ''
      }
    }

    type Stored = { save: Save; revision: number; exists: boolean }

    /** Reads what the store holds, or null when it cannot be read or is from a newer build. */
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

    /**
     * Keeps both sessions' guides, logs and active choice while the counters
     * stay the applied save's. Counters are not summed, so work the store has
     * already paid for is never paid twice.
     */
    const reconcile = (local: Save, applied: Save): Save => {
      const merged = mergeSaves(local, applied)

      return {
        ...applied,
        activeSpeciesId: merged.activeSpeciesId,
        roster: merged.roster,
        keepsake: merged.keepsake,
        log: merged.log,
        createdAt: merged.createdAt,
      }
    }

    /** Writes the local view after folding in whatever another session stored first. */
    const persist = (): Promise<void> => {
      const run = queue.then(async () => {
        if (save === null || isBlocked || !isDirty) return

        const local = save
        const stored = await readStored()

        if (stored === null) return

        const merged = reconcile(local, stored.save)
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
        isBlocked = true

        return
      }

      const envelope = envelopeOf(raw)

      if ((envelope !== null && isFutureSave(envelope.save)) || (envelope === null && isFutureSave(raw))) {
        save = defaultSave(now())
        isBlocked = true

        return
      }

      revision = envelope?.revision ?? 0
      save = normalizeSave(envelope?.save ?? raw, now())
      const next = ensureStarter(save, projectRoot, now())

      if (next !== save) {
        save = next
        isDirty = true
        await persist()
      }
    }

    const stateOf = (): VibePetsState => {
      const current = save ?? defaultSave(now())
      const active = activeOwned(current)
      const species = active === null ? null : speciesOf(active.speciesId)
      const { found, total } = completionOf(current)
      const keepsakeOptions = keepsakeOptionsOf(current)
      const visitorSpecies = visitor === null ? null : speciesOf(visitor.s)

      return {
        familiar:
          active !== null && species !== null
            ? {
                id: species.id,
                name: petNameOf(active, species),
                title: petTitleOf(active, species),
                glyph: species.glyph,
                rarity: species.rarity,
                affinity: AFFINITY_LABELS[species.affinity],
                affinityID: species.affinity,
                flavor: stageFlavorOf(species, stageOf(active.stars)),
                stars: active.stars,
                isPrismatic: active.stars >= MAX_STARS,
                stage: stageOf(active.stars),
                stageLabel: stageLabelOf(active.stars),
              }
            : null,
        progress: current.progress,
        hatchCost: HATCH_COST,
        found,
        total,
        hatches: current.hatches,
        goal: goalOf(current),
        keepsake:
          current.keepsake === undefined || current.keepsake === null || keepsakeOptions.length === 0
            ? null
            : {
                chosen: current.keepsake.chosen,
                options: keepsakeOptions.map(entry => ({
                  id: entry.id,
                  rarity: entry.rarity,
                  affinity: AFFINITY_LABELS[entry.affinity],
                  affinityID: entry.affinity,
                  stars: current.roster.find(owned => owned.speciesId === entry.id)?.stars ?? 0,
                })),
              },
        visitor:
          visitor === null || visitorSpecies === null
            ? null
            : {
                id: visitorSpecies.id,
                title: visitor.t,
                glyph: visitorSpecies.glyph,
                rarity: visitorSpecies.rarity,
                affinity: AFFINITY_LABELS[visitorSpecies.affinity],
                affinityID: visitorSpecies.affinity,
                flavor: stageFlavorOf(visitorSpecies, stageOf(visitor.st)),
                stars: visitor.st,
                isPrismatic: visitor.st >= MAX_STARS,
                stage: stageOf(visitor.st),
                stageLabel: stageLabelOf(visitor.st),
                project: visitor.p ?? null,
                keeper: visitor.k ?? null,
                hatches: visitor.h,
              },
        types: typeCollectionsOf(current).map(collection => ({
          id: collection.affinity,
          label: collection.label,
          found: collection.found,
          total: collection.total,
          complete: collection.complete,
        })),
        guide: SPECIES.map(entry => {
          const owned = current.roster.find(candidate => candidate.speciesId === entry.id)
          const stage = owned === undefined ? 1 : stageOf(owned.stars)

          return {
            id: entry.id,
            name: owned !== undefined ? petNameOf(owned, entry) : entry.name,
            glyph: entry.glyph,
            ascii: entry.ascii,
            rarity: entry.rarity,
            affinity: AFFINITY_LABELS[entry.affinity],
            affinityID: entry.affinity,
            flavor: owned === undefined ? entry.flavor : stageFlavorOf(entry, stage),
            owned: owned !== undefined,
            stars: owned?.stars ?? 0,
            active: current.activeSpeciesId === entry.id,
          }
        }),
        log: current.log.slice(0, 14),
        options: { keeperName: options.keeperName, glyphs: options.glyphs },
      }
    }

    const cardOf = (): VibePetsCard => {
      const current = save ?? defaultSave(now())
      const repo = repoNameOf(projectRoot)
      const postcard = postcardOf(current, options, repo)
      const code = postcard === null ? null : encodePostcard(postcard)

      return {
        card: cardText(current, options, repo),
        footer: footerLine(current, options, repo),
        link: code === null ? null : shareUrlOf(code, SHARE_BASE),
        code,
      }
    }

    const announce = async (action: Action, outcome: Outcome): Promise<void> => {
      await emitRpc?.('changed', {})

      const feedback = feedbackOf(action.kind)

      if (feedback !== null) {
        await emitRpc?.('acted', {
          kind: feedback.kind,
          label: feedback.label,
          points: feedback.points,
        })
      }

      const hatch = outcome.hatches.at(-1)

      if (hatch !== undefined) {
        const rank = rankOf(outcome.save.hatches)
        const before = rankOf(outcome.save.hatches - outcome.hatches.length)

        await emitRpc?.('hatched', {
          id: hatch.species.id,
          isNew: hatch.isNew,
          label: hatch.label,
          name: hatch.name,
          rarity: hatch.species.rarity,
          stars: hatch.stars,
          rank: rank.name,
          level: rank.level,
          isRankUp: rank.name !== before.name,
          isKeepsake: hatch.isKeepsake,
          hasKeepsake: outcome.save.keepsake !== undefined && outcome.save.keepsake !== null,
          isEvolution: hatch.isEvolution,
          stage: hatch.stage,
          ...(hatch.completedType === null ? {} : { completedType: AFFINITY_LABELS[hatch.completedType] }),
        })
      }
    }

    /**
     * Applies one action to the freshest stored save, so two live sessions add
     * to the same egg instead of overwriting each other's progress. A store
     * that cannot be read still plays the action locally, just without saving,
     * the way a newer-schema save does.
     */
    const apply = async (action: Action): Promise<Outcome | null> => {
      if (save === null) return null

      let outcome: Outcome | null = null
      const run = queue.then(async () => {
        if (save === null) return

        const stored = await readStored()

        if (stored === null) {
          outcome = applyAction(save, action)
          save = outcome.save

          return
        }

        const next = applyAction(stored.save, action)

        outcome = next
        save = reconcile(save, next.save)

        // A hatch becomes the familiar everyone sees, the way it does in the
        // Claude Code adapter, even though reconcile prefers the local choice.
        if (next.hatches.length > 0) {
          save = { ...save, activeSpeciesId: next.save.activeSpeciesId }
        }

        revision = Math.max(revision, stored.revision) + 1

        await ctx.storage.set(SAVE_KEY, { revision, save })
      })

      queue = run.catch(() => undefined)

      await run.catch(() => undefined)

      return outcome
    }

    /** Pulls in a newer save another session wrote, without touching local-only choices. */
    const sync = async (): Promise<void> => {
      if (save === null || isBlocked) return

      const stored = await readStored()

      if (stored === null || !stored.exists) return

      const local = save
      const incoming = stored.save
      // Timestamps alone collide inside one millisecond, so counters and the
      // guide length are the tie-breakers.
      const isNewer =
        stored.revision > revision ||
        incoming.updatedAt > local.updatedAt ||
        incoming.hatches > local.hatches ||
        incoming.stats.actions > local.stats.actions ||
        incoming.stats.commits > local.stats.commits ||
        incoming.stats.testsGreen > local.stats.testsGreen ||
        incoming.stats.edits > local.stats.edits ||
        incoming.roster.length > local.roster.length

      if (!isNewer) return

      save = reconcile(local, incoming)
      revision = Math.max(revision, stored.revision)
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

      const outcome = await apply(action)

      if (outcome !== null) await announce(action, outcome)
    }

    await load()

    const rpc = await ctx.rpc.register(VibePetsRpc, {
      getState: async () => {
        await sync()

        return stateOf()
      },
      focus: async input => {
        const speciesID = stringOf(recordOf(input).speciesID)

        if (save !== null && speciesID !== '') {
          const next = setActive(save, speciesID, now())

          if (next !== save) {
            save = next
            isDirty = true
            await persist().catch(() => undefined)
            await emitRpc?.('changed', {})
          }
        }

        return {}
      },
      rename: async input => {
        const nickname = stringOf(recordOf(input).nickname)

        if (save !== null) {
          const next = renameActive(save, nickname, now())

          if (next !== save) {
            save = next
            isDirty = true
            await persist().catch(() => undefined)
            await emitRpc?.('changed', {})
          }
        }

        return {}
      },
      keepsake: async input => {
        const speciesID = stringOf(recordOf(input).speciesID)

        if (save !== null && speciesID !== '') {
          const next = chooseKeepsake(save, speciesID, now())

          if (next !== save) {
            save = next
            isDirty = true
            await persist().catch(() => undefined)
            await emitRpc?.('changed', {})
          }
        }

        return {}
      },
      visit: async input => {
        const code = stringOf(recordOf(input).code).trim()

        visitor = code === '' ? null : decodePostcard(code)
        await emitRpc?.('changed', {})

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
          await persist().catch(() => undefined)
          await emitRpc?.('changed', {})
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
