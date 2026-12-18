import { activeLuck, activePower } from './loot'
import { petPowerOf } from './pet'
import { isTriple } from './reels'
import { rollOf } from './rng'
import type { Charm, Pet, Strike } from './types'

export const REEL_COUNT = 3
export const REEL_BASE = 0.5
export const REEL_LUCK_CAP = 0.75

export type Attack = Pick<Strike, 'damage' | 'reels' | 'style' | 'note'>

/**
 * Three independent rolls. Each hit is a full strike: damage is the pet's
 * power times the hit count. A miss deals nothing; a triple triples the hit.
 * The charm's hit symbol is cosmetic; its ability changes the roll.
 */
export function strikeOf(pet: Pet, charm: Charm | null, seed: string): Attack {
  const chance = Math.min(REEL_LUCK_CAP, REEL_BASE + activeLuck(charm))
  const ability = charm?.ability ?? null
  let reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}`) < chance) as [boolean, boolean, boolean]
  let note: string | null = null

  if (ability === 'wild') {
    reels[0] = true
    note = 'CHARM: first roll hit'
  }

  let hits = reels.filter(hit => hit).length

  if (ability === 'fetch' && hits === 0) {
    reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}:fetch`) < chance) as [boolean, boolean, boolean]
    hits = reels.filter(hit => hit).length
    note = 'CHARM: miss rolled again'
  }

  if (ability === 'tease') {
    const blank = reels.findIndex(hit => !hit)

    if (blank !== -1) {
      reels[blank] = rollOf(`${seed}:reel:${blank}:tease`) < chance
      hits = reels.filter(hit => hit).length
      note = 'CHARM: one miss rolled again'
    }
  }

  let multiplier = hits

  if (ability === 'mark' && hits === 1) {
    multiplier = 2
    note = 'CHARM: single hit x2'
  }

  if (ability === 'jingle' && isTriple(reels)) {
    multiplier = 4
    note = 'CHARM: triple x4'
  }

  return {
    damage: (petPowerOf(pet) + activePower(charm)) * multiplier,
    reels,
    style: charm?.style ?? null,
    note,
  }
}
