import { activeLuck, activePower } from './loot'
import { rollOf } from './rng'
import type { Charm, Pet, Strike } from './types'

export const REEL_COUNT = 3
export const REEL_BASE = 0.5
export const REEL_LUCK_CAP = 0.75

export type Attack = Pick<Strike, 'damage' | 'reels' | 'style'>

/**
 * Three independent reels. Every hit adds one damage. The charm style only
 * chooses the hit mark; it does not change the odds or the damage.
 */
export function strikeOf(pet: Pet, charm: Charm | null, seed: string): Attack {
  const chance = Math.min(REEL_LUCK_CAP, REEL_BASE + activeLuck(charm))
  const reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}`) < chance) as [boolean, boolean, boolean]
  const reelBonus = reels.filter(hit => hit).length

  return {
    damage: pet.power + activePower(charm) + reelBonus,
    reels,
    style: charm?.style ?? null,
  }
}
