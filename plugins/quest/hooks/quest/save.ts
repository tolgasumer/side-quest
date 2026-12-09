import { speciesOf } from './catalog'
import { HATCH_COST, LOG_LIMIT, MAX_STARS, SAVE_SCHEMA } from './constants'
import type { LogEntry, Owned, Save, Stats } from './types'

const wholeNumber = (value: unknown, fallback: number, min: number, max: number): number => {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback

  return Math.min(max, Math.max(min, Math.floor(value)))
}

const logTextAt = (value: unknown): string => (typeof value === 'string' ? value : '')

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
    const speciesId = typeof record.speciesId === 'string' ? record.speciesId : ''

    if (speciesOf(speciesId) === null || seen.has(speciesId)) continue

    seen.add(speciesId)
    kept.push({
      speciesId,
      stars: wholeNumber(record.stars, 1, 1, MAX_STARS),
      genomeSeed: typeof record.genomeSeed === 'string' && record.genomeSeed !== '' ? record.genomeSeed : `save:${speciesId}`,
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
  const wanted = typeof record.activeSpeciesId === 'string' ? record.activeSpeciesId : null
  const activeSpeciesId =
    wanted !== null && roster.some(entry => entry.speciesId === wanted) ? wanted : (roster[0]?.speciesId ?? null)

  return {
    schemaVersion: SAVE_SCHEMA,
    activeSpeciesId,
    progress: wholeNumber(record.progress, 0, 0, HATCH_COST - 1),
    hatches: wholeNumber(record.hatches, 0, 0, Number.MAX_SAFE_INTEGER),
    roster,
    stats: statsOf(record.stats),
    log: logOf(record.log),
    createdAt: wholeNumber(record.createdAt, now, 0, Number.MAX_SAFE_INTEGER),
    updatedAt: wholeNumber(record.updatedAt, now, 0, Number.MAX_SAFE_INTEGER),
  }
}
