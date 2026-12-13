import { SPECIES, speciesOf } from './catalog'
import { MAX_STARS } from './constants'
import { hashOf } from './rng'
import type { Keepsake, Save, Species } from './types'

const OPTION_COUNT = 3

const cloneOf = (save: Save): Save => JSON.parse(JSON.stringify(save)) as Save

/** The keepsake choices that still make sense: not already at three stars. */
export function keepsakeOptionsOf(save: Save): Species[] {
  const keepsake = save.keepsake

  if (keepsake === undefined || keepsake === null) return []

  const stars = new Map(save.roster.map(entry => [entry.speciesId, entry.stars]))

  return keepsake.speciesIds
    .map(id => speciesOf(id))
    .filter((species): species is Species => species !== null)
    .filter(species => (stars.get(species.id) ?? 0) < MAX_STARS)
}

/** The chosen species, or null when there is no choice yet or it is no longer valid. */
export function keepsakeChosenOf(save: Save): Species | null {
  const keepsake = save.keepsake

  if (keepsake === undefined || keepsake === null || keepsake.chosen === null) return null
  if (!keepsake.speciesIds.includes(keepsake.chosen)) return null

  const species = speciesOf(keepsake.chosen)

  if (species === null) return null

  const owned = save.roster.find(entry => entry.speciesId === species.id)

  return owned !== undefined && owned.stars >= MAX_STARS ? null : species
}

/**
 * Builds the three choices for a rank-up. It prefers pets the keeper has not
 * met, then pets that can still gain a star. The order is seeded, so the same
 * rank-up always offers the same eggs.
 */
export function makeKeepsake(save: Save, now: number): Keepsake | null {
  const stars = new Map(save.roster.map(entry => [entry.speciesId, entry.stars]))
  const missing = SPECIES.filter(species => !stars.has(species.id))
  const pool =
    missing.length > 0
      ? missing
      : SPECIES.filter(species => (stars.get(species.id) ?? 0) < MAX_STARS)

  if (pool.length === 0) return null

  const seed = `keepsake:${save.hatches}:${save.createdAt}`
  const speciesIds = [...pool]
    .sort(
      (left, right) =>
        hashOf(`${seed}:${left.id}`) - hashOf(`${seed}:${right.id}`) || left.id.localeCompare(right.id),
    )
    .slice(0, OPTION_COUNT)
    .map(species => species.id)

  return { at: now, speciesIds, chosen: null }
}

/** Picks one of the offered eggs. The choice can be changed until the hatch. */
export function chooseKeepsake(save: Save, speciesId: string, now: number): Save {
  const keepsake = save.keepsake

  if (keepsake === undefined || keepsake === null) return save
  if (keepsake.chosen === speciesId) return save
  if (!keepsakeOptionsOf(save).some(species => species.id === speciesId)) return save

  const next = cloneOf(save)

  if (next.keepsake !== undefined && next.keepsake !== null) next.keepsake.chosen = speciesId

  next.updatedAt = now

  return next
}

/** Reads a stored keepsake, dropping unknown or duplicate species. */
export function normalizeKeepsake(raw: unknown): Keepsake | null {
  if (typeof raw !== 'object' || raw === null) return null

  const record = raw as Record<string, unknown>
  const rawIds = Array.isArray(record.speciesIds) ? record.speciesIds : []
  const speciesIds: string[] = []

  for (const id of rawIds) {
    if (typeof id !== 'string' || speciesOf(id) === null || speciesIds.includes(id)) continue

    speciesIds.push(id)

    if (speciesIds.length >= OPTION_COUNT) break
  }

  if (speciesIds.length === 0) return null

  const chosen =
    typeof record.chosen === 'string' && speciesIds.includes(record.chosen) ? record.chosen : null
  const at =
    typeof record.at === 'number' && Number.isFinite(record.at) ? Math.max(0, Math.floor(record.at)) : 0

  return { at, speciesIds, chosen }
}
