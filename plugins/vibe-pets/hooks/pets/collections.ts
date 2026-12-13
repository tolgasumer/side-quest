import { AFFINITIES, AFFINITY_LABELS, SPECIES } from './catalog'
import type { Affinity, Save } from './types'

/** One type's collection: how many of its pets are in the guide, and whether all are. */
export type TypeCollection = {
  affinity: Affinity
  label: string
  found: number
  total: number
  complete: boolean
}

/** How far along each of the four type collections is. Derived from the roster, never saved. */
export function typeCollectionsOf(save: Save): TypeCollection[] {
  const owned = new Set(save.roster.map(entry => entry.speciesId))

  return AFFINITIES.map(affinity => {
    const members = SPECIES.filter(species => species.affinity === affinity)
    const found = members.filter(species => owned.has(species.id)).length

    return {
      affinity,
      label: AFFINITY_LABELS[affinity],
      found,
      total: members.length,
      complete: found === members.length,
    }
  })
}

/** The type that is one pet away, if any, so the Next line can point at a real finish line. */
export function closestTypeOf(save: Save): TypeCollection | null {
  const oneAway = typeCollectionsOf(save)
    .filter(collection => !collection.complete && collection.total - collection.found === 1)
    .sort(
      (left, right) =>
        right.found - left.found ||
        left.total - right.total ||
        left.affinity.localeCompare(right.affinity),
    )

  return oneAway[0] ?? null
}
