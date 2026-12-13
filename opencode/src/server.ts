import { readFile, stat } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'

import { Plugin } from '@opencode/plugin'

import { actionOf } from '../../plugins/vibe-pets/hooks/pets/actions'
import { cardText, footerLine, repoNameOf } from '../../plugins/vibe-pets/hooks/pets/card'
import { AFFINITY_LABELS, SPECIES, speciesOf } from '../../plugins/vibe-pets/hooks/pets/catalog'
import { HATCH_COST, MAX_STARS } from '../../plugins/vibe-pets/hooks/pets/constants'
import { activeOwned, applyAction, completionOf, ensureStarter, setActive } from '../../plugins/vibe-pets/hooks/pets/engine'
import { titledName } from '../../plugins/vibe-pets/hooks/pets/names'
import { defaultSave, isFutureSave, normalizeSave } from '../../plugins/vibe-pets/hooks/pets/save'
import { optionsOf } from '../../plugins/vibe-pets/hooks/pets/settings'
import type { Action, Save, ToolEvent } from '../../plugins/vibe-pets/hooks/pets/types'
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
    let revision = 0
    let isBlocked = false
    let queue: Promise<void> = Promise.resolve()
    let emitRpc: ((name: 'changed' | 'hatched', data: Record<string, unknown>) => Promise<void>) | null = null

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

    const persist = (): Promise<void> => {
      const run = queue.then(async () => {
        if (save === null || isBlocked) return

        revision += 1
        await ctx.storage.set(SAVE_KEY, { revision, save })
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
        await persist()
      }
    }

    const stateOf = (): VibePetsState => {
      const current = save ?? defaultSave(now())
      const active = activeOwned(current)
      const species = active === null ? null : speciesOf(active.speciesId)
      const { found, total } = completionOf(current)

      return {
        familiar:
          active !== null && species !== null
            ? {
                id: species.id,
                name: species.name,
                title: titledName(species.name, active.genomeSeed),
                glyph: species.glyph,
                rarity: species.rarity,
                affinity: AFFINITY_LABELS[species.affinity],
                flavor: species.flavor,
                stars: active.stars,
                isPrismatic: active.stars >= MAX_STARS,
              }
            : null,
        progress: current.progress,
        hatchCost: HATCH_COST,
        found,
        total,
        hatches: current.hatches,
        guide: SPECIES.map(entry => {
          const owned = current.roster.find(candidate => candidate.speciesId === entry.id)

          return {
            id: entry.id,
            name: entry.name,
            glyph: entry.glyph,
            ascii: entry.ascii,
            rarity: entry.rarity,
            affinity: AFFINITY_LABELS[entry.affinity],
            flavor: entry.flavor,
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

      return {
        card: cardText(current, options, repo),
        footer: footerLine(current, options, repo),
      }
    }

    const apply = async (action: Action): Promise<void> => {
      if (save === null) return

      const outcome = applyAction(save, action)

      save = outcome.save
      await persist().catch(() => undefined)
      await emitRpc?.('changed', {})

      const hatch = outcome.hatches.at(-1)

      if (hatch !== undefined) {
        await emitRpc?.('hatched', {
          label: hatch.label,
          name: hatch.species.name,
          rarity: hatch.species.rarity,
          stars: hatch.stars,
        })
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

      if (action === null) return

      await apply(action)
    }

    await load()

    const rpc = await ctx.rpc.register(VibePetsRpc, {
      getState: async () => stateOf(),
      focus: async input => {
        const speciesID = stringOf(recordOf(input).speciesID)

        if (save !== null && speciesID !== '') {
          const next = setActive(save, speciesID, now())

          if (next !== save) {
            save = next
            await persist().catch(() => undefined)
            await emitRpc?.('changed', {})
          }
        }

        return {}
      },
      card: async () => cardOf(),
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
