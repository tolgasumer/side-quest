import { fightTripleCountOf } from './fight'
import { petNameOf } from './pet'
import { isTriple } from './reels'
import type { Pet, Strike } from './types'

/** One short pet reaction for the panel. Kept small so it never becomes noise. */
export function petMoodOf(pet: Pet, lastStrike: Strike | null, hasPendingCharm = false): string | null {
  const name = petNameOf(pet)

  if (lastStrike === null) return hasPendingCharm ? `${name} is waiting for your choice.` : null
  if (lastStrike.drop?.rarity === 'mythic') return `${name} found something shiny.`
  if (lastStrike.evolved) return `${name} feels different now...`
  if (lastStrike.killed || lastStrike.moment?.kind === 'boss-down') {
    return fightTripleCountOf(lastStrike) > 0 ? `${name} pounces!` : `${name} is very proud.`
  }
  if (lastStrike.escaped) {
    return lastStrike.damage === 0 ? `${name} stares at the ceiling.` : `${name} needs a minute.`
  }
  if (isTriple(lastStrike.reels)) return `${name} pounces!`
  if (!lastStrike.reels.some(Boolean)) return `${name} stares at the ceiling.`

  return `${name} did a little wiggle.`
}
