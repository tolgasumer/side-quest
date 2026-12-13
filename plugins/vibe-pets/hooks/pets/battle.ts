import { activeLuck, activePower } from './loot'
import { rollOf } from './rng'
import type { Charm, Pet, Strike } from './types'

export const REEL_COUNT = 3
export const REEL_BASE = 0.5
export const REEL_LUCK_CAP = 0.75

export type Attack = Pick<Strike, 'damage' | 'reels' | 'style' | 'note'>

export function strikeOf(pet: Pet, charm: Charm | null, seed: string): Attack {
  const chance = Math.min(REEL_LUCK_CAP, REEL_BASE + activeLuck(charm))
  const reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}`) < chance) as [boolean, boolean, boolean]
  let reelBonus = reels.filter(hit => hit).length
  let note: string | null = null

  if (charm?.style === 'heavy') {
    if (reelBonus === REEL_COUNT) {
      reelBonus = 6
      note = 'TRIPLE x2'
    }
  } else if (charm?.style === 'precise') {
    const blank = reels.findIndex(hit => !hit)

    if (blank !== -1) {
      reels[blank] = rollOf(`${seed}:reel:${blank}:reroll`) < chance
      reelBonus = reels.filter(hit => hit).length
      note = 'REROLL'
    }
  } else if (charm?.style === 'wild') {
    reels[0] = true
    reelBonus = reels.filter(hit => hit).length
    note = 'WILD'
  }

  return {
    damage: pet.power + activePower(charm) + reelBonus,
    reels,
    style: charm?.style ?? null,
    note,
  }
}
