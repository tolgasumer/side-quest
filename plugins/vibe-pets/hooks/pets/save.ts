import { speciesOf } from './catalog'
import { HATCH_COST, LOG_LIMIT, MAX_STARS, SAVE_SCHEMA } from './constants'
import { normalizeKeepsake } from './keepsake'
import { cleanNickname } from './names'
import type { LogEntry, Owned, Save, Stats } from './types'

const wholeNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback

  return Math.min(max, Math.max(min, Math.floor(value)))
}

const logTextAt = (value: unknown): string => (typeof value === 'string' ? value : '')

/** Species that changed ids before release; old saves keep their pet. */
const OLD_SPECIES: Record<string, string> = { miso: 'cinder' }

const speciesIdOf = (value: unknown): string => {
  const id = typeof value === 'string' ? value : ''

  return OLD_SPECIES[id] ?? id
}

const statsOf = (value: unknown): Stats => {
  const source = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const count = (key: keyof Stats): number => wholeNumber(source[key], 0, 0, Number.MAX_SAFE_INTEGER)

  return {
    edits: count('edits'),
    linesDeleted: count('linesDeleted'),
    testsGreen: count('testsGreen'),
    testsRed: count('testsRed'),
    commits: count('commits'),
    actions: count('actions'),
    points: count('points'),
    hatches: count('hatches'),
    duplicates: count('duplicates'),
  }
}

const rosterOf = (value: unknown, now: number): Owned[] => {
  if (!Array.isArray(value)) return []

  const seen = new Set<string>()
  const kept: Owned[] = []

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue

    const record = entry as Record<string, unknown>
    const speciesId = speciesIdOf(record.speciesId)

    if (speciesOf(speciesId) === null || seen.has(speciesId)) continue

    seen.add(speciesId)

    const nickname = cleanNickname(record.nickname)
    const nicknameAt = wholeNumber(record.nicknameAt, 0, 0, Number.MAX_SAFE_INTEGER)

    kept.push({
      speciesId,
      stars: wholeNumber(record.stars, 1, 1, MAX_STARS),
      genomeSeed: typeof record.genomeSeed === 'string' && record.genomeSeed !== '' ? record.genomeSeed : `save:${speciesId}`,
      ...(nickname === '' ? {} : { nickname }),
      ...(nicknameAt === 0 ? {} : { nicknameAt }),
      firstFoundAt: wholeNumber(record.firstFoundAt, now, 0, Number.MAX_SAFE_INTEGER),
      lastFoundAt: wholeNumber(record.lastFoundAt, now, 0, Number.MAX_SAFE_INTEGER),
    })
  }

  return kept
}

const logOf = (value: unknown): LogEntry[] => {
  if (!Array.isArray(value)) return []

  const kept: LogEntry[] = []

  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null) continue

    const record = entry as Record<string, unknown>
    const text = logTextAt(record.text)

    if (text === '') continue

    kept.push({ at: wholeNumber(record.at, 0, 0, Number.MAX_SAFE_INTEGER), text })

    if (kept.length >= LOG_LIMIT) break
  }

  return kept
}

/** True when the stored value was written by a newer build this one must not downgrade. */
export function isFutureSave(raw: unknown): boolean {
  if (typeof raw !== 'object' || raw === null) return false

  const version = (raw as Record<string, unknown>).schemaVersion

  return typeof version === 'number' && Number.isFinite(version) && version > SAVE_SCHEMA
}

const STAT_KEYS: readonly (keyof Stats)[] = [
  'edits',
  'linesDeleted',
  'testsGreen',
  'testsRed',
  'commits',
  'actions',
  'points',
  'hatches',
  'duplicates',
]

/**
 * Combines two saves without losing either side's roster, log or counters. Two
 * sessions may earn at the same time; the union of their guides is safer than
 * whichever snapshot happened to land last.
 */
export function mergeSaves(local: Save, remote: Save): Save {
  const owned = new Map<string, Owned>()

  for (const entry of [...remote.roster, ...local.roster]) {
    const kept = owned.get(entry.speciesId)

    if (kept === undefined) {
      owned.set(entry.speciesId, { ...entry })
      continue
    }

    kept.stars = Math.max(kept.stars, entry.stars)

    const keptAt = kept.nicknameAt ?? 0
    const entryAt = entry.nicknameAt ?? 0

    if (entryAt > keptAt) {
      if (entry.nickname === undefined) delete kept.nickname
      else kept.nickname = entry.nickname

      kept.nicknameAt = entry.nicknameAt
    } else if (entryAt === keptAt && entry.nickname !== undefined) {
      kept.nickname = entry.nickname
    }

    kept.firstFoundAt = Math.min(kept.firstFoundAt, entry.firstFoundAt)
    kept.lastFoundAt = Math.max(kept.lastFoundAt, entry.lastFoundAt)
  }

  const roster = [...owned.values()]
  const stats = statsOf({})

  for (const key of STAT_KEYS) stats[key] = Math.max(local.stats[key], remote.stats[key])

  const seen = new Set<string>()
  const log = [...local.log, ...remote.log]
    .filter(entry => {
      const key = `${entry.at}:${entry.text}`

      if (seen.has(key)) return false

      seen.add(key)

      return true
    })
    .sort((left, right) => right.at - left.at)
    .slice(0, LOG_LIMIT)
  const hatches = Math.max(local.hatches, remote.hatches, stats.hatches)
  const progress = Math.min(HATCH_COST - 1, Math.max(local.progress, remote.progress))
  const updatedAt = Math.max(local.updatedAt, remote.updatedAt)
  // Timestamps can collide inside one millisecond. More hatches means the
  // action that consumed a keepsake wins over the snapshot from before it.
  const newer =
    local.updatedAt > remote.updatedAt
      ? local
      : remote.updatedAt > local.updatedAt
        ? remote
        : local.hatches >= remote.hatches
          ? local
          : remote
  const keepsake = newer.keepsake ?? null

  stats.hatches = Math.max(stats.hatches, hatches)
  // Keep the normal invariant points = hatches * HATCH_COST + progress.
  stats.points = Math.max(stats.points, progress + hatches * HATCH_COST)

  const activeSpeciesId =
    (local.activeSpeciesId !== null && owned.has(local.activeSpeciesId) ? local.activeSpeciesId : null) ??
    (remote.activeSpeciesId !== null && owned.has(remote.activeSpeciesId) ? remote.activeSpeciesId : null) ??
    roster[0]?.speciesId ??
    null

  return {
    schemaVersion: SAVE_SCHEMA,
    activeSpeciesId,
    progress,
    hatches,
    roster,
    ...(keepsake === null ? {} : { keepsake }),
    stats,
    log,
    createdAt: Math.min(local.createdAt, remote.createdAt),
    updatedAt,
  }
}

export function defaultSave(now: number): Save {
  return {
    schemaVersion: SAVE_SCHEMA,
    activeSpeciesId: null,
    progress: 0,
    hatches: 0,
    roster: [],
    stats: statsOf({}),
    log: [],
    createdAt: now,
    updatedAt: now,
  }
}

/** Reads any stored value into a Save. A damaged or older value keeps what it can. */
export function normalizeSave(raw: unknown, now: number): Save {
  const fallback = defaultSave(now)

  if (typeof raw !== 'object' || raw === null) return fallback

  const record = raw as Record<string, unknown>
  const roster = rosterOf(record.roster, now)
  const wanted = speciesIdOf(record.activeSpeciesId)
  const activeSpeciesId =
    wanted !== null && roster.some(entry => entry.speciesId === wanted) ? wanted : (roster[0]?.speciesId ?? null)
  const keepsake = normalizeKeepsake(record.keepsake)

  return {
    schemaVersion: SAVE_SCHEMA,
    activeSpeciesId,
    progress: wholeNumber(record.progress, 0, 0, HATCH_COST - 1),
    hatches: wholeNumber(record.hatches, 0, 0, Number.MAX_SAFE_INTEGER),
    roster,
    ...(keepsake === null ? {} : { keepsake }),
    stats: statsOf(record.stats),
    log: logOf(record.log),
    createdAt: wholeNumber(record.createdAt, now, 0, Number.MAX_SAFE_INTEGER),
    updatedAt: wholeNumber(record.updatedAt, now, 0, Number.MAX_SAFE_INTEGER),
  }
}
