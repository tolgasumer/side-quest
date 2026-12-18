import { charmAbilitiesOf } from './abilities'
import { activeLuck, activePower } from './loot'
import { attackPowerOf } from './pet'
import { isTriple } from './reels'
import { rollOf } from './rng'
import type { Charm, Pet, Strike } from './types'

export const REEL_COUNT = 3
export const REEL_BASE = 0.5
export const REEL_LUCK_CAP = 0.75

export type Attack = Pick<Strike, 'damage' | 'reels' | 'style' | 'note'>

export function appendNote(current: string | null, next: string): string {
  return current === null || current === '' ? next : `${current} · ${next}`
}

/**
 * Three independent rolls. Each hit is a full strike: damage is the pet's
 * power times the hit count. A miss deals nothing; a triple triples the hit.
 * The charm's hit icon changes only the look; its abilities and boon change the roll.
 */
export function strikeOf(pet: Pet, charm: Charm | null, seed: string): Attack {
  const chance = Math.min(REEL_LUCK_CAP, REEL_BASE + activeLuck(charm))
  const abilities = new Set(charm === null ? [] : charmAbilitiesOf(charm))
  let reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}`) < chance) as [boolean, boolean, boolean]
  let note: string | null = null

  if (abilities.has('wild')) {
    reels[0] = true
    note = 'CHARM: first roll hit'
  }

  let hits = reels.filter(hit => hit).length

  if (abilities.has('fetch') && hits === 0) {
    reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}:fetch`) < chance) as [boolean, boolean, boolean]
    hits = reels.filter(hit => hit).length
    note = appendNote(note, 'CHARM: miss rolled again')
  }

  if (abilities.has('tease')) {
    const blank = reels.findIndex(hit => !hit)

    if (blank !== -1) {
      reels[blank] = rollOf(`${seed}:reel:${blank}:tease`) < chance
      hits = reels.filter(hit => hit).length
      note = appendNote(note, 'CHARM: one miss rolled again')
    }
  }

  let multiplier = hits

  if (abilities.has('mark') && hits === 1) {
    multiplier = 2
    note = appendNote(note, 'CHARM: single hit x2')
  }

  if (abilities.has('jingle') && isTriple(reels)) {
    multiplier = 4
    note = appendNote(note, 'CHARM: triple x4')
  }

  if (charm?.boon === 'giant' && isTriple(reels)) {
    multiplier += 1
    note = appendNote(note, 'BOON: triple +1x')
  }

  if (charm?.boon === 'fury' && hits === 2) {
    multiplier = 3
    note = appendNote(note, 'BOON: two hits x3')
  }

  return {
    damage: attackPowerOf(pet, activePower(charm)) * multiplier,
    reels,
    style: charm?.style ?? null,
    note,
  }
}
