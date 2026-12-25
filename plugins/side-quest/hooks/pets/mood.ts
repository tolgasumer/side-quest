import { fightTripleCountOf } from './fight'
import { petNameOf } from './pet'
import { isTriple } from './reels'
import type { Pet, PetSpecies, Strike } from './types'

type MoodKey =
  | 'waiting'
  | 'mythic'
  | 'evolved'
  | 'winTriple'
  | 'win'
  | 'escapeBlank'
  | 'escape'
  | 'triple'
  | 'blank'
  | 'wiggle'

type MoodLine = (name: string) => string

const MOODS: Record<PetSpecies, Record<MoodKey, MoodLine>> = {
  cat: {
    waiting: name => `${name} is waiting for your choice.`,
    mythic: name => `${name} bats the shiny thing across the floor.`,
    evolved: name => `${name} stretches and pretends nothing happened.`,
    winTriple: name => `${name} pounces, then grooms a paw.`,
    win: name => `${name} is very proud.`,
    escapeBlank: name => `${name} stares at the ceiling.`,
    escape: name => `${name} needs a minute.`,
    triple: name => `${name} pounces!`,
    blank: name => `${name} stares at the ceiling.`,
    wiggle: name => `${name} did a little wiggle.`,
  },
  fox: {
    waiting: name => `${name} is waiting for your choice.`,
    mythic: name => `${name} dives nose-first at the shiny thing.`,
    evolved: name => `${name} yips at their new shape.`,
    winTriple: name => `${name} bounces in a happy circle!`,
    win: name => `${name} wags and grins.`,
    escapeBlank: name => `${name} flops over with a sigh.`,
    escape: name => `${name} whines at the boss's trail.`,
    triple: name => `${name} pounces!`,
    blank: name => `${name} flops over with a sigh.`,
    wiggle: name => `${name} did a little wiggle.`,
  },
  owl: {
    waiting: name => `${name} is waiting for your choice.`,
    mythic: name => `${name} tilts their head at the shiny thing.`,
    evolved: name => `${name} spreads their wings, calm as ever.`,
    winTriple: name => `${name} blinks twice, very satisfied.`,
    win: name => `${name} gives a slow, proud nod.`,
    escapeBlank: name => `${name} watches the ceiling in silence.`,
    escape: name => `${name} ruffles their feathers and waits.`,
    triple: name => `${name} blinks twice, very satisfied.`,
    blank: name => `${name} watches the ceiling in silence.`,
    wiggle: name => `${name} did a small wiggle.`,
  },
}

function moodKeyOf(pet: Pet, lastStrike: Strike | null, hasPendingCharm: boolean): MoodKey | null {
  if (lastStrike === null) return hasPendingCharm ? 'waiting' : null
  if (lastStrike.drop?.rarity === 'mythic') return 'mythic'
  if (lastStrike.evolved) return 'evolved'
  if (lastStrike.killed || lastStrike.moment?.kind === 'boss-down') {
    return fightTripleCountOf(lastStrike) > 0 ? 'winTriple' : 'win'
  }
  if (lastStrike.escaped) return lastStrike.damage === 0 ? 'escapeBlank' : 'escape'
  if (isTriple(lastStrike.reels)) return 'triple'
  if (!lastStrike.reels.some(Boolean)) return 'blank'

  return 'wiggle'
}

/** One short pet reaction for the panel, with a little species personality. */
export function petMoodOf(pet: Pet, lastStrike: Strike | null, hasPendingCharm = false): string | null {
  const key = moodKeyOf(pet, lastStrike, hasPendingCharm)

  if (key === null) return null

  const lines = MOODS[pet.species] ?? MOODS.fox

  return lines[key](petNameOf(pet))
}
