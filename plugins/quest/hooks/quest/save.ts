import { itemOf } from './catalog'
import { INVENTORY_LIMIT, LOG_LIMIT, SAVE_SCHEMA } from './constants'
import type { Encounter, LogEntry, Owned, Save, Slot, Stats } from './types'

const SLOTS: readonly Slot[] = ['hand', 'armor', 'trinket', 'pet']

const wholeNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback

  return Math.min(max, Math.max(min, Math.floor(value)))
}

const textAt = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback

const statsOf = (value: unknown): Stats => {
  const source = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const count = (key: keyof Stats): number => wholeNumber(source[key], 0, 0, Number.MAX_SAFE_INTEGER)

  return {
    edits: count('edits'),
    linesDeleted: count('linesDeleted'),
    testsGreen: count('testsGreen'),
    testsRed: count('testsRed'),
    commits: count('commits'),
    rolls: count('rolls'),
    foes: count('foes'),
    deaths: count('deaths'),
    actions: count('actions'),
    drops: count('drops'),
  }
}

const inventoryOf = (value: unknown, now: number): Owned[] => {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()
  const kept: Owned[] = []

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue

    const record = entry as Record<string, unknown>
    const id = typeof record.itemId === 'string' ? record.itemId : ''

    if (itemOf(id) === null || seen.has(id)) continue

    seen.add(id)
    kept.push({ itemId: id, at: wholeNumber(record.at, now, 0, Number.MAX_SAFE_INTEGER), isNew: record.isNew === true })

    if (kept.length >= INVENTORY_LIMIT) break
  }

  return kept
}

const encounterOf = (value: unknown): Encounter | null => {
  if (typeof value !== 'object' || value === null) return null

  const record = value as Record<string, unknown>
  const foe = typeof record.foe === 'string' ? record.foe : ''
  const maxHp = wholeNumber(record.maxHp, 0, 1, 1_000_000)

  if (foe === '') return null

  return {
    foe,
    maxHp,
    hp: wholeNumber(record.hp, maxHp, 0, maxHp),
    round: wholeNumber(record.round, 1, 1, 1_000_000),
  }
}

const logOf = (value: unknown): LogEntry[] => {
  if (!Array.isArray(value)) return []

  const kept: LogEntry[] = []

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue

    const record = entry as Record<string, unknown>
    const text = typeof record.text === 'string' ? record.text : ''

    if (text === '') continue

    kept.push({ at: wholeNumber(record.at, 0, 0, Number.MAX_SAFE_INTEGER), text })

    if (kept.length >= LOG_LIMIT) break
  }

  return kept
}

export function defaultSave(now: number, name: string): Save {
  return {
    schemaVersion: SAVE_SCHEMA,
    hero: { name, level: 1, xp: 0, gold: 0, hp: 50 },
    equipped: { hand: null, armor: null, trinket: null, pet: null },
    inventory: [],
    stats: statsOf({}),
    streak: 0,
    guard: 0,
    encounter: null,
    log: [],
    createdAt: now,
    updatedAt: now,
  }
}

/** Reads any stored value into a Save. A value from an older or damaged save keeps what it can. */
export function normalizeSave(raw: unknown, now: number, name: string): Save {
  const fallback = defaultSave(now, name)

  if (typeof raw !== 'object' || raw === null) return fallback

  const record = raw as Record<string, unknown>
  const hero = (typeof record.hero === 'object' && record.hero !== null ? record.hero : {}) as Record<string, unknown>
  const equippedRaw = (typeof record.equipped === 'object' && record.equipped !== null ? record.equipped : {}) as Record<string, unknown>
  const inventory = inventoryOf(record.inventory, now)
  const owned = new Set(inventory.map(entry => entry.itemId))
  const equipped = { ...fallback.equipped }

  for (const slot of SLOTS) {
    const id = typeof equippedRaw[slot] === 'string' ? (equippedRaw[slot] as string) : null

    if (id !== null && owned.has(id) && itemOf(id)?.slot === slot) equipped[slot] = id
  }

  return {
    schemaVersion: SAVE_SCHEMA,
    hero: {
      name: textAt(hero.name, name),
      level: wholeNumber(hero.level, 1, 1, 50),
      xp: wholeNumber(hero.xp, 0, 0, 10_000_000),
      gold: wholeNumber(hero.gold, 0, 0, Number.MAX_SAFE_INTEGER),
      hp: wholeNumber(hero.hp, 50, 0, 1_000_000),
    },
    equipped,
    inventory,
    stats: statsOf(record.stats),
    streak: wholeNumber(record.streak, 0, 0, 1_000_000),
    guard: wholeNumber(record.guard, 0, 0, 1),
    encounter: encounterOf(record.encounter),
    log: logOf(record.log),
    createdAt: wholeNumber(record.createdAt, now, 0, Number.MAX_SAFE_INTEGER),
    updatedAt: wholeNumber(record.updatedAt, now, 0, Number.MAX_SAFE_INTEGER),
  }
}
