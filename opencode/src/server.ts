import { readFile, stat } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'

import { Plugin } from '@opencode/plugin'

import { actionOf } from '../../plugins/side-quest/hooks/pets/actions'
import { bossIntroOf, bossSpinLimitOf, bossTraitOf, cycleOf } from '../../plugins/side-quest/hooks/pets/boss'
import { cardText, footerLine, repoNameOf } from '../../plugins/side-quest/hooks/pets/card'
import { duelCodeOf, duelIntroText, resolveDuel } from '../../plugins/side-quest/hooks/pets/duel'
import {
  applyTurn,
  averageSpinOf,
  canEvolve,
  changeSpecies,
  currentWinChanceOf,
  equipCharm,
  evolvePet,
  fuseCharm,
  namePet,
  powerOf,
  queueWorkTurn,
  redrawCharm,
  resolveQueuedTurn,
  spinPreviewOf,
  trainOffline,
  winPreviewOf,
} from '../../plugins/side-quest/hooks/pets/engine'
import { charmEffectText, fuseValueOf } from '../../plugins/side-quest/hooks/pets/loot'
import { petMoodOf } from '../../plugins/side-quest/hooks/pets/mood'
import { greetingOf, offlineGreetingOf } from '../../plugins/side-quest/hooks/pets/moments'
import { canChangeSpecies, cleanPetName, petGlyph, petNameOf, speciesOf, stageOf } from '../../plugins/side-quest/hooks/pets/pet'
import {
  defaultSave,
  isFutureSave,
  mergeSaves,
  normalizeSave,
} from '../../plugins/side-quest/hooks/pets/save'
import { optionsOf } from '../../plugins/side-quest/hooks/pets/settings'
import { encodePostcard, postcardOf, shareUrlOf } from '../../plugins/side-quest/hooks/pets/postcard'
import { SHARE_BASE } from '../../plugins/side-quest/hooks/pets/constants'
import type { Action, Charm, PetSave, Strike, ToolEvent } from '../../plugins/side-quest/hooks/pets/types'
import { actionsForPreset, buildPlaytestProfile, playtestInfo, runPlaytestScenario } from './playtest'
import {
  SideQuestPlaytestRpc,
  SideQuestRpc,
  type BossView,
  type CharmView,
  type PetCard,
  type PetState,
  type PetView,
  type StrikeView,
} from './rpc'

const SAVE_KEY = 'save-v2'
const PLAYTEST_SAVE_KEY = 'save-v2-playtest'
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

const charmView = (charm: Charm | null): CharmView | null =>
  charm === null
    ? null
    : {
        name: charm.name,
        style: charm.style,
        ability: charm.ability,
        secondAbility: charm.secondAbility,
        boon: charm.boon,
        rarity: charm.rarity,
        tier: charm.tier,
        power: charm.power,
        xp: charm.xp,
        luck: charm.luck ?? 0,
        dropChance: charm.dropChance ?? 0,
        effect: charmEffectText(charm),
        fuse: fuseValueOf(charm),
        redrawn: charm.redrawn === true,
      }

const strikeView = (strike: Strike | null): StrikeView | null =>
  strike === null
    ? null
    : {
        damage: strike.damage,
        reels: [...strike.reels],
        style: strike.style,
        note: strike.note,
        xp: strike.xp,
        leveled: strike.leveled,
        evolved: strike.evolved,
        form: strike.form,
        killed: strike.killed,
        escaped: strike.escaped,
        bossName: strike.bossName,
        bossDepth: strike.bossDepth ?? 1,
        bossStartHp: strike.bossStartHp,
        bossMaxHp: strike.bossMaxHp,
        spinLimit: strike.spinLimit ?? Math.max(strike.rounds.length, 1),
        rolls: strike.rolls,
        rounds: strike.rounds.map(round => ({
          damage: round.damage,
          reels: [...round.reels],
          note: round.note,
          hp: round.hp,
        })),
        medals: [...strike.medals],
        warmUp: strike.warmUp,
        moment: strike.moment,
      }

const petView = (save: PetSave): PetView => ({
  species: save.pet.species,
  name: save.pet.name,
  stage: stageOf(save.pet.level),
  glyph: petGlyph(save.pet.species, save.pet.level, save.pet.evolutions),
  level: save.pet.level,
  power: powerOf(save),
  xp: save.pet.xp,
  threshold: save.pet.threshold,
  evolutions: save.pet.evolutions,
  evolvedPower: save.pet.evolvedPower,
  keepsakes: save.pet.keepsakes,
  canEvolve: canEvolve(save),
  canChangeSpecies: canChangeSpecies(save),
  record: { ...save.record },
})

const bossView = (save: PetSave): BossView => ({
  name: save.boss.name,
  depth: save.boss.depth,
  cycle: cycleOf(save.boss.depth),
  champion: save.boss.champion,
  hp: save.boss.hp,
  maxHp: save.boss.maxHp,
  elite: save.boss.elite,
  hits: save.boss.hits,
  limit: bossSpinLimitOf(save.boss.depth, save.boss.retry),
  retry: save.boss.retry,
  trait: { ...bossTraitOf(save.boss.depth) },
  intro: bossIntroOf(save.boss.depth),
})

export default Plugin.define({
  id: 'side-quest',
  async setup(ctx) {
    const options = optionsOf(ctx.options)
    const playtest = ctx.options.playtest === true
    const saveKey = playtest ? PLAYTEST_SAVE_KEY : SAVE_KEY
    const projectRoot = ctx.location.project.canonical || ctx.location.directory
    const now = () => Date.now()

    const prior = new Map<string, string>()
    const patchRemoved = new Map<string, number>()

    let save: PetSave | null = null
    let greeting: string | null = null
    let revision = 0
    let isBlocked = false
    let isDirty = false
    const pendingActions = new Map<string, Action[]>()
    let lastStrike: Strike | null = null
    let strikeSerial = 0
    let emitRpc: ((name: 'changed', data: Record<string, unknown>) => Promise<void>) | null = null
    let queue: Promise<void> = Promise.resolve()
    let operations: Promise<unknown> = Promise.resolve()

    const serialize = <T>(task: () => Promise<T>): Promise<T> => {
      const run = operations.then(task, task)
      operations = run.then(() => undefined, () => undefined)

      return run
    }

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

    type Stored = { save: PetSave; revision: number; exists: boolean }

    const readStored = async (): Promise<Stored | null> => {
      let raw: unknown

      try {
        raw = await ctx.storage.get(saveKey)
      } catch {
        return null
      }

      if (raw === undefined || raw === null) {
        return { save: defaultSave(now()), revision: 0, exists: false }
      }

      const envelope = envelopeOf(raw)

      if (envelope === null) {
        return { save: defaultSave(now()), revision: 0, exists: true }
      }

      if (isFutureSave(envelope.save)) {
        isBlocked = true

        return null
      }

      return {
        save: normalizeSave(envelope.save, now()),
        revision: envelope.revision,
        exists: true,
      }
    }

    const persist = (): Promise<void> => {
      const run = queue.then(async () => {
        if (save === null || isBlocked || !isDirty) return

        const target = save
        const stored = await readStored()

        if (stored === null) return

        // An empty store has nothing to merge with; write the live save as-is.
        const merged = stored.exists ? mergeSaves(target, stored.save) : target
        const nextRevision = Math.max(revision, stored.revision) + 1

        await ctx.storage.set(saveKey, { revision: nextRevision, save: merged })
        revision = nextRevision

        if (save === target) {
          save = merged
          isDirty = false
        } else if (save !== null) {
          save = mergeSaves(save, merged)
          isDirty = true
          void persist()
        }
      })

      queue = run.catch(() => undefined)

      return run
    }

    const load = async (): Promise<void> => {
      let raw: unknown

      try {
        raw = await ctx.storage.get(saveKey)
      } catch {
        save = defaultSave(now())
        greeting = null
        return
      }

      if (raw === undefined || raw === null) {
        save = defaultSave(now())
        greeting = null
        revision = 0
        return
      }

      const envelope = envelopeOf(raw)

      if (envelope === null) {
        save = defaultSave(now())
        greeting = null
        revision = 0
        isDirty = true
        return
      }

      if (isFutureSave(envelope.save)) {
        isBlocked = true
        save = defaultSave(now())
        greeting = null

        return
      }

      const at = now()
      const loaded = normalizeSave(envelope.save, at)
      const baseGreeting = greetingOf(loaded, at)
      const offline = trainOffline(loaded, at)

      save = offline.save
      greeting = offline.xp > 0
        ? offlineGreetingOf(petNameOf(save.pet), offline.xp, offline.hours, offline.stage)
        : baseGreeting
      revision = envelope.revision
      if (offline.xp > 0) isDirty = true
    }

    const sync = async (): Promise<void> => {
      if (save === null || isBlocked) return

      const stored = await readStored()

      if (stored === null || stored.revision <= revision) return

      save = mergeSaves(save, stored.save)
      revision = stored.revision
    }

    const catchUpOffline = (): void => {
      if (save === null) return

      const offline = trainOffline(save, now())

      if (offline.xp === 0) return

      save = offline.save
      greeting = offlineGreetingOf(petNameOf(save.pet), offline.xp, offline.hours, offline.stage)
      isDirty = true
    }

    const settleCharm = (resolved: PetSave): void => {
      const settled = resolveQueuedTurn(resolved, now())

      save = settled.save

      if (settled.outcome !== null) {
        lastStrike = settled.outcome.strike
        strikeSerial += 1
        greeting = null
      }

      isDirty = true
    }

    const flushDirty = async (): Promise<void> => {
      if (!isDirty || isBlocked) return

      await persist()
      await emitRpc?.('changed', {})
    }

    const syncAndCatchUp = async (): Promise<PetSave> => {
      await sync()
      catchUpOffline()

      return save ?? defaultSave(now())
    }

    const readSave = async (): Promise<PetSave> => {
      const current = await syncAndCatchUp()
      await flushDirty()

      return save ?? current
    }

    const writableSave = async (): Promise<PetSave> => {
      if (isBlocked) throw new Error('Side Quest save is from a newer version and cannot be changed.')

      await sync()

      if (isBlocked) throw new Error('Side Quest save is from a newer version and cannot be changed.')

      catchUpOffline()

      return save ?? defaultSave(now())
    }

    const stateOf = (): PetState => {
      const current = save ?? defaultSave(now())
      const drop = current.pendingCharm

      return {
        pet: petView(current),
        boss: bossView(current),
        greeting,
        charm: charmView(current.charm),
        drop: charmView(drop),
        avgSpin: averageSpinOf(current),
        spinPreview: drop === null ? null : spinPreviewOf(current, drop),
        winChance: currentWinChanceOf(current),
        winPreview: drop === null ? null : winPreviewOf(current, drop),
        queuedTurns: current.queuedTurns.length,
        mood: petMoodOf(current.pet, lastStrike, drop !== null),
        lastStrike: strikeView(lastStrike),
        strikeSerial,
        playtest,
        options: { keeperName: options.keeperName, glyphs: options.glyphs },
      }
    }

    const cardOf = (): PetCard => {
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

    const replacePlaytestSave = async (next: PetSave, strike: Strike | null): Promise<void> => {
      const normalized = normalizeSave(next, now())
      const stored = await readStored()

      if (stored === null) return

      const nextRevision = Math.max(revision, stored.revision) + 1

      await ctx.storage.set(saveKey, { revision: nextRevision, save: normalized })
      save = normalized
      revision = nextRevision
      isDirty = false
      isBlocked = false
      greeting = null
      lastStrike = strike
      pendingActions.clear()
      if (strike !== null) strikeSerial += 1
      await emitRpc?.('changed', {})
    }

    const after = async (event: {
      tool: string
      input: unknown
      id: string
      sessionID?: string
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

      const sessionID = event.sessionID ?? ''
      const list = pendingActions.get(sessionID)

      if (list === undefined) pendingActions.set(sessionID, [action])
      else list.push(action)
    }

    const applyIdle = async (sessionID: string): Promise<void> => {
      await sync()
      catchUpOffline()

      if (save === null) {
        pendingActions.delete(sessionID)
        return
      }

      const current = save
      const actions = pendingActions.get(sessionID) ?? []
      pendingActions.delete(sessionID)

      if (actions.length > 0) {
        const seed = actions.at(-1)?.seed ?? `idle:${now()}`

        if (current.pendingCharm === null) {
          const outcome = applyTurn(current, actions, seed, now())

          if (outcome !== null) {
            save = outcome.save
            lastStrike = outcome.strike
            strikeSerial += 1
            greeting = null
            isDirty = true
          }
        } else {
          const queued = queueWorkTurn(current, actions, seed, now())

          if (queued !== current) {
            save = queued
            isDirty = true
          }
        }
      }

      if (!isDirty) return

      await persist()
      await emitRpc?.('changed', {})
    }

    await load()
    if (isDirty) await persist().catch(() => undefined)

    const rpc = await ctx.rpc.register(SideQuestRpc, {
      getState: () => serialize(async () => {
        await readSave()

        return stateOf()
      }),
      pet: input => serialize(async () => {
        const species = speciesOf(recordOf(input).species)
        const current = await writableSave()

        if (species !== null) {
          const next = changeSpecies(current, species, now())

          if (next !== current) {
            save = next
            isDirty = true
          }
        }

        await flushDirty()

        return {}
      }),
      name: input => serialize(async () => {
        const name = cleanPetName(recordOf(input).name)
        const current = await writableSave()

        if (name !== '') {
          const next = namePet(current, name, now())

          if (next !== current) {
            save = next
            isDirty = true
          }
        }

        await flushDirty()

        return {}
      }),
      equip: () => serialize(async () => {
        const current = await writableSave()

        if (current.pendingCharm !== null) settleCharm(equipCharm(current, current.pendingCharm, now()))

        await flushDirty()

        return {}
      }),
      fuse: () => serialize(async () => {
        const current = await writableSave()

        if (current.pendingCharm !== null) settleCharm(fuseCharm(current, now()))

        await flushDirty()

        return {}
      }),
      redraw: () => serialize(async () => {
        const current = await writableSave()

        if (current.pendingCharm !== null && current.pendingCharm.redrawn !== true) {
          const next = redrawCharm(current, `redraw:${current.pendingCharm.id}`, now())

          if (next !== current) {
            save = next
            isDirty = true
          }
        }

        await flushDirty()

        return {}
      }),
      evolve: () => serialize(async () => {
        const current = await writableSave()

        if (canEvolve(current)) {
          save = evolvePet(current, now())
          isDirty = true
        }

        await flushDirty()

        return {}
      }),
      duel: input => serialize(async () => {
        const code = stringOf(recordOf(input).code).trim()
        const current = await readSave()

        if (code === '') {
          const own = duelCodeOf(current)

          return {
            ok: true,
            text: duelIntroText(own, petNameOf(current.pet)),
            summary: 'Duel code ready',
            code: own,
            link: null,
          }
        }

        const resolved = resolveDuel(current, code, now())

        if (resolved === null) {
          return {
            ok: false,
            text: 'That duel code is not valid.',
            summary: 'That duel code is not valid.',
            code: null,
            link: null,
          }
        }

        return {
          ok: true,
          text: resolved.text,
          summary: resolved.summary,
          code: null,
          link: resolved.link,
        }
      }),
      card: () => serialize(async () => {
        await readSave()

        return cardOf()
      }),
    })

    emitRpc = (name, data) => rpc.events.emit(name, data as never)

    let playtestTurnSerial = 0
    const playtestTurn = async (presetId: string): Promise<void> => {
      const at = now()
      const actions = actionsForPreset(presetId, at)

      if (actions === null) throw new Error('Unknown playtest turn preset.')

      const seed = `playtest:turn:${at}:${playtestTurnSerial}`
      playtestTurnSerial += 1
      const current = await writableSave()

      if (current.pendingCharm !== null) {
        const queued = queueWorkTurn(current, actions, seed, at)

        if (queued !== current) {
          save = queued
          isDirty = true
        }
      } else {
        const outcome = applyTurn(current, actions, seed, at)

        if (outcome !== null) {
          save = outcome.save
          lastStrike = outcome.strike
          strikeSerial += 1
          greeting = null
          isDirty = true
        }
      }

      await flushDirty()
    }

    const playtestRpc = playtest
      ? await ctx.rpc.register(SideQuestPlaytestRpc, {
          info: () => serialize(async () => playtestInfo()),
          turn: input =>
            serialize(async () => {
              await playtestTurn(stringOf(recordOf(input).preset))

              return {}
            }),
          scenario: input =>
            serialize(async () => {
              const result = runPlaytestScenario(stringOf(recordOf(input).id), now())

              if (result === null) throw new Error('Unknown playtest scenario.')

              await replacePlaytestSave(result.save, result.strike)

              return {}
            }),
          reset: input =>
            serialize(async () => {
              const profile = stringOf(recordOf(input).profile) || 'fresh'
              const next = buildPlaytestProfile(profile, now())

              if (next === null) throw new Error('Unknown playtest profile.')

              await replacePlaytestSave(next, null)

              return {}
            }),
        })
      : null

    const controller = new AbortController()

    if (!playtest) {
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
            sessionID: String(event.sessionID ?? ''),
            status: 'completed',
            result: event.result as { metadata?: Record<string, unknown> },
          })
        } else {
          await after({
            tool: event.tool,
            input: event.input,
            id: String(event.id),
            sessionID: String(event.sessionID ?? ''),
            status: 'error',
          })
        }
      })

      void (async () => {
        try {
          for await (const event of ctx.event.subscribe({ types: ['session.idle'], signal: controller.signal })) {
            const sessionID = stringOf(recordOf(recordOf(event).data).sessionID)
            await serialize(() => applyIdle(sessionID)).catch(() => undefined)
          }
        } catch {
          // The session closing is not an error the game needs to report.
        }
      })()
    }

    return async () => {
      controller.abort()
      await playtestRpc?.dispose()
      await rpc.dispose()
    }
  },
})
