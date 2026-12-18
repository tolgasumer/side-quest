import { activeLuck, activePower } from './loot'
import { rollOf } from './rng'
import type { Charm, Pet, Strike } from './types'

export const REEL_COUNT = 3
export const REEL_BASE = 0.5
export const REEL_LUCK_CAP = 0.75

export type Attack = Pick<Strike, 'damage' | 'reels' | 'style'>

/**
 * Three independent reels. Each hit is a full strike: damage is the pet's
 * power times the hit count. A miss deals nothing; a triple triples the hit.
 * The charm style only chooses the mark on a hit.
 */
export function strikeOf(pet: Pet, charm: Charm | null, seed: string): Attack {
  const chance = Math.min(REEL_LUCK_CAP, REEL_BASE + activeLuck(charm))
  const reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}`) < chance) as [boolean, boolean, boolean]
  const hits = reels.filter(hit => hit).length

  return {
    damage: (pet.power + activePower(charm)) * hits,
    reels,
    style: charm?.style ?? null,
  }
}
