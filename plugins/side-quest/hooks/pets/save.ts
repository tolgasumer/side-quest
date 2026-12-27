import { abilityIdOf, boonIdOf } from './abilities'
import { BOSS_MAX_DEPTH, MAX_QUEUED_TURNS, bossOf } from './boss'
import { styleOf } from './loot'
import {
  LEVEL_POWER,
  PET_SPECIES,
  START_LEVEL,
  START_POWER,
  START_THRESHOLD,
  START_XP,
  THRESHOLD_STEP,
  WORK_XP,
  cleanPetName,
  petPowerOf,
  speciesOf,
  trimQueuedActions,
  workXpOf,
} from './pet'
import type { Action, ActionKind, Boss, Charm, PetRecord, PetSave, Pet, QueuedTurn, Rarity } from './types'

export const SCHEMA_VERSION = 2

const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic']

function whole(value: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback

  return Math.min(max, Math.max(min, number))
}

function fraction(value: unknown, fallback: number, min = 0, max = 1, digits = 2): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  const safe = Math.min(max, Math.max(min, number))
  const factor = 10 ** digits

  return Math.round(safe * factor) / factor
}

function charmOf(value: unknown): Charm | null {
  if (typeof value !== 'object' || value === null) return null

  const source = value as Record<string, unknown>
  const rarity = typeof source.rarity === 'string' && (RARITIES as readonly string[]).includes(source.rarity)
    ? (source.rarity as Rarity)
    : 'common'
  const name = typeof source.name === 'string'
    ? source.name.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).trim()
    : ''

  if (name === '') return null

  const ability = abilityIdOf(source.ability) ?? 'guard'
  const rawSecond = abilityIdOf(source.secondAbility)
  const secondAbility = rawSecond !== null && rawSecond !== ability ? rawSecond : null

  return {
    id: typeof source.id === 'string' ? source.id.slice(0, 32) : 'charm',
    name,
    style: styleOf(source.style) ?? 'heavy',
    ability,
    secondAbility,
    boon: rarity === 'mythic' ? boonIdOf(source.boon) : null,
    rarity,
    tier: whole(source.tier, 1, 1, 1_000_000),
    power: whole(source.power, 0, 0, 1_000_000),
    xp: whole(source.xp, 0, 0, 1_000_000),
    luck: fraction(source.luck, 0, 0, 0.25),
    dropChance: fraction(source.dropChance, 0, 0, 1, 6),
    ...(source.redrawn === true ? { redrawn: true } : {}),
  }
}

function petOf(raw: unknown): Pet {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const species = speciesOf(source.species) ?? 'fox'
  const level = whole(source.level, START_LEVEL, 1, 1_000_000)
  const threshold = whole(source.threshold, START_THRESHOLD + (level - 1) * THRESHOLD_STEP, 2, 1_000_000_000)

  return {
    species: (PET_SPECIES as readonly string[]).includes(species) ? species : 'fox',
    name: cleanPetName(source.name),
    level,
    xp: whole(source.xp, START_XP, 0, 1_000_000_000),
    threshold,
    power: whole(source.power, START_POWER + (level - 1) * LEVEL_POWER, 1, 1_000_000_000_000),
    evolutions: whole(source.evolutions, 0, 0, 1_000_000),
    evolvedPower: whole(source.evolvedPower, 0, 0, 1_000_000_000_000),
    keepsakes: whole(source.keepsakes, 0, 0, 1_000_000_000_000),
  }
}

function bossOfSave(raw: unknown): Boss {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const depth = whole(source.depth, 1, 1, BOSS_MAX_DEPTH)
  const generated = bossOf(depth)
  const maxHp = whole(source.maxHp, generated.maxHp, 1, 1_000_000_000_000)

  return {
    name: generated.name,
    depth,
    champion: generated.champion,
    hp: whole(source.hp, maxHp, 0, maxHp),
    maxHp,
    elite: generated.elite,
    hits: whole(source.hits, 0, 0, 1_000),
    retry: source.retry === true,
  }
}

const ACTION_KINDS: readonly ActionKind[] = ['edit', 'delete', 'test-green', 'test-red', 'commit', 'bash']

function queuedTurnOf(raw: unknown): QueuedTurn | null {
  if (typeof raw !== 'object' || raw === null) return null

  const source = raw as Record<string, unknown>
  const list = Array.isArray(source.actions) ? source.actions.slice(0, 256) : []
  const actions: Action[] = []

  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) continue

    const item = entry as Record<string, unknown>
    const kind = typeof item.kind === 'string' && (ACTION_KINDS as readonly string[]).includes(item.kind)
      ? (item.kind as ActionKind)
      : null

    if (kind === null || WORK_XP[kind] === 0) continue

    actions.push({
      kind,
      tool: typeof item.tool === 'string' ? item.tool.slice(0, 40) : 'Edit',
      lines: whole(item.lines, 0, 0, 1_000_000),
      at: whole(item.at, 0, 0, Number.MAX_SAFE_INTEGER),
      seed: typeof item.seed === 'string' ? item.seed.slice(0, 120) : 'queued',
    })
  }

  const trimmed = trimQueuedActions(actions)

  if (trimmed.length === 0 || workXpOf(trimmed) === 0) return null

  const at = whole(source.at, 0, 0, Number.MAX_SAFE_INTEGER)
  const seed = typeof source.seed === 'string' && source.seed.trim() !== ''
    ? source.seed.slice(0, 120)
    : `queued:${at}`

  return { actions: trimmed, seed, at }
}

function queuedTurnsOf(rawTurns: unknown): QueuedTurn[] {
  const entries = Array.isArray(rawTurns) ? rawTurns : []
  const turns: QueuedTurn[] = []

  for (const entry of entries) {
    if (turns.length >= MAX_QUEUED_TURNS) break

    const turn = queuedTurnOf(entry)

    if (turn !== null) turns.push(turn)
  }

  return turns
}

export function defaultRecord(): PetRecord {
  return { wins: 0, escapes: 0, streak: 0, bestStreak: 0, champions: 0, mythics: 0 }
}

function recordOf(raw: unknown): PetRecord {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const streak = whole(source.streak, 0)

  return {
    wins: whole(source.wins, 0),
    escapes: whole(source.escapes, 0),
    streak,
    bestStreak: Math.max(streak, whole(source.bestStreak, 0)),
    champions: whole(source.champions, 0),
    mythics: whole(source.mythics, 0),
  }
}

export function defaultSave(now: number): PetSave {
  return {
    schemaVersion: SCHEMA_VERSION,
    pet: {
      species: 'fox',
      name: '',
      level: START_LEVEL,
      xp: START_XP,
      threshold: START_THRESHOLD,
      power: START_POWER,
      evolutions: 0,
      evolvedPower: 0,
      keepsakes: 0,
    },
    charm: null,
    pendingCharm: null,
    queuedTurns: [],
    boss: bossOf(1),
    record: defaultRecord(),
    createdAt: now,
    updatedAt: now,
  }
}

/** A damaged or foreign save falls back to the fields it can trust. */
export function normalizeSave(raw: unknown, now: number): PetSave {
  if (typeof raw !== 'object' || raw === null) return defaultSave(now)

  const source = raw as Record<string, unknown>

  if (source.schemaVersion !== SCHEMA_VERSION) return defaultSave(now)

  const pendingCharm = charmOf(source.pendingCharm)

  return {
    schemaVersion: SCHEMA_VERSION,
    pet: petOf(source.pet),
    charm: charmOf(source.charm),
    pendingCharm,
    queuedTurns: pendingCharm === null ? [] : queuedTurnsOf(source.queuedTurns),
    boss: bossOfSave(source.boss),
    record: recordOf(source.record),
    createdAt: whole(source.createdAt, now),
    updatedAt: whole(source.updatedAt, now),
  }
}

function progressOf(save: PetSave): readonly number[] {
  return [
    save.pet.evolutions,
    petPowerOf(save.pet),
    save.boss.depth,
    save.pet.level,
    save.pet.xp,
  ]
}

function isFurther(left: PetSave, right: PetSave): boolean {
  const a = progressOf(left)
  const b = progressOf(right)

  for (let index = 0; index < a.length; index += 1) {
    const gap = (a[index] ?? 0) - (b[index] ?? 0)

    if (gap !== 0) return gap > 0
  }

  return false
}

/**
 * Two live sessions can add to the same pet. The further pet wins, and an
 * exact progress tie goes to the newer save. A pending charm only survives
 * when it is newer than the winning save. Records keep the best of both.
 */
export function mergeSaves(local: PetSave, remote: PetSave): PetSave {
  const winner = isFurther(remote, local)
    ? remote
    : isFurther(local, remote)
      ? local
      : remote.updatedAt > local.updatedAt
        ? remote
        : local
  const other = winner === remote ? local : remote
  const newerPending = other.updatedAt > winner.updatedAt
  const pendingCharm = winner.pendingCharm ?? (newerPending ? other.pendingCharm : null)
  const carryOther = winner.pendingCharm === null && newerPending && other.pendingCharm !== null
  const queued = pendingCharm === null ? [] : carryOther ? other.queuedTurns : winner.queuedTurns

  return {
    ...winner,
    pet: { ...winner.pet },
    charm: winner.charm === null ? null : { ...winner.charm },
    pendingCharm: pendingCharm === null ? null : { ...pendingCharm },
    queuedTurns: queued.map(turn => ({ ...turn, actions: turn.actions.map(action => ({ ...action })) })),
    boss: { ...winner.boss },
    record: {
      wins: Math.max(winner.record.wins, other.record.wins),
      escapes: Math.max(winner.record.escapes, other.record.escapes),
      streak: winner.record.streak,
      bestStreak: Math.max(winner.record.bestStreak, other.record.bestStreak),
      champions: Math.max(winner.record.champions, other.record.champions),
      mythics: Math.max(winner.record.mythics, other.record.mythics),
    },
    createdAt: Math.min(winner.createdAt, other.createdAt),
    updatedAt: Math.max(winner.updatedAt, other.updatedAt),
  }
}

export function cloneSave(save: PetSave): PetSave {
  return {
    ...save,
    pet: { ...save.pet },
    charm: save.charm === null ? null : { ...save.charm },
    pendingCharm: save.pendingCharm === null ? null : { ...save.pendingCharm },
    queuedTurns: save.queuedTurns.map(turn => ({
      ...turn,
      actions: turn.actions.map(action => ({ ...action })),
    })),
    boss: { ...save.boss },
    record: { ...save.record },
  }
}

export function isFutureSave(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false

  const version = (raw as Record<string, unknown>).schemaVersion

  return typeof version === 'number' && version > SCHEMA_VERSION
}
