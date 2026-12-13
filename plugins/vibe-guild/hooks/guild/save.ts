import { CLASS_ORDER } from './classes'
import type { Charm, ClassName, GuildSave, Hero, Rarity } from './types'

export const SCHEMA_VERSION = 1
export const START_POWER = 4
export const START_THRESHOLD = 6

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

function classOf(value: unknown, fallback: ClassName = 'Warrior'): ClassName {
  return typeof value === 'string' && (CLASS_ORDER as readonly string[]).includes(value) ? (value as ClassName) : fallback
}

function classOrNull(value: unknown): ClassName | null {
  return typeof value === 'string' && (CLASS_ORDER as readonly string[]).includes(value) ? (value as ClassName) : null
}

function charmOf(value: unknown): Charm | null {
  if (typeof value !== 'object' || value === null) return null

  const source = value as Record<string, unknown>
  const className = classOf(source.className, 'Warrior')
  const rarity = typeof source.rarity === 'string' && (RARITIES as readonly string[]).includes(source.rarity)
    ? (source.rarity as Rarity)
    : 'common'
  const name = typeof source.name === 'string' ? source.name.slice(0, 80) : ''

  if (name === '') return null

  const tie = source.tie === true && className !== 'Rogue'
  const luck = fraction(source.luck, 0, 0, 0.25)

  return {
    id: typeof source.id === 'string' ? source.id.slice(0, 32) : 'charm',
    name,
    className,
    rarity,
    power: whole(source.power, 0, 0, 5),
    xp: whole(source.xp, 0, 0, 5),
    tie,
    luck: className === 'Rogue' && source.tie === true
      ? Math.max(luck, rarity === 'common' ? 0.05 : 0.1)
      : luck,
    dropChance: fraction(source.dropChance, 0, 0, 1, 6),
  }
}

function heroOf(raw: unknown): Hero {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}
  const level = whole(source.level, 0, 0, 10_000)
  const threshold = whole(source.threshold, START_THRESHOLD + level * 2, 2, 10_000)

  return {
    className: classOf(source.className),
    power: whole(source.power, START_POWER, 1, 1_000_000),
    level,
    xp: whole(source.xp, 0, 0, 1_000_000),
    threshold,
    wins: whole(source.wins, 0),
    losses: whole(source.losses, 0),
    charm: charmOf(source.charm),
  }
}

export function defaultSave(now: number): GuildSave {
  return {
    schemaVersion: SCHEMA_VERSION,
    hero: {
      className: 'Warrior',
      power: START_POWER,
      level: 0,
      xp: 0,
      threshold: START_THRESHOLD,
      wins: 0,
      losses: 0,
      charm: null,
    },
    pendingCharm: null,
    pendingLean: null,
    pity: 0,
    createdAt: now,
    updatedAt: now,
  }
}

/** A damaged or foreign save falls back to the fields it can trust. */
export function normalizeSave(raw: unknown, now: number): GuildSave {
  if (typeof raw !== 'object' || raw === null) return defaultSave(now)

  const source = raw as Record<string, unknown>

  if (source.schemaVersion !== SCHEMA_VERSION) return defaultSave(now)

  return {
    schemaVersion: SCHEMA_VERSION,
    hero: heroOf(source.hero),
    pendingCharm: charmOf(source.pendingCharm),
    pendingLean: classOrNull(source.pendingLean),
    pity: whole(source.pity, 0, 0, 100),
    createdAt: whole(source.createdAt, now),
    updatedAt: whole(source.updatedAt, now),
  }
}

function progressOf(save: GuildSave): number {
  return save.hero.level * 1000 + save.hero.xp
}

/**
 * Two live sessions can add to the same guild. The further hero wins; the record
 * and pity are the largest each side has seen.
 */
export function mergeSaves(local: GuildSave, remote: GuildSave): GuildSave {
  const winner = progressOf(remote) > progressOf(local) ? remote : local
  const other = winner === remote ? local : remote
  const newerPending = other.updatedAt > winner.updatedAt

  return {
    ...winner,
    hero: {
      ...winner.hero,
      wins: Math.max(winner.hero.wins, other.hero.wins),
      losses: Math.max(winner.hero.losses, other.hero.losses),
    },
    pendingCharm: winner.pendingCharm ?? (newerPending ? other.pendingCharm : null),
    pendingLean: winner.pendingLean ?? (newerPending ? other.pendingLean : null),
    pity: Math.max(winner.pity, other.pity),
    createdAt: Math.min(winner.createdAt, other.createdAt),
    updatedAt: Math.max(winner.updatedAt, other.updatedAt),
  }
}

export function cloneSave(save: GuildSave): GuildSave {
  return {
    ...save,
    hero: {
      ...save.hero,
      charm: save.hero.charm === null ? null : { ...save.hero.charm },
    },
    pendingCharm: save.pendingCharm === null ? null : { ...save.pendingCharm },
  }
}

export function isLevelReady(save: GuildSave): boolean {
  return save.hero.xp >= save.hero.threshold
}

export function isFutureSave(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false

  const version = (raw as Record<string, unknown>).schemaVersion

  return typeof version === 'number' && version > SCHEMA_VERSION
}
