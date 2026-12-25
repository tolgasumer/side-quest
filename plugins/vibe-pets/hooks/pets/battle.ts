import { charmAbilitiesOf } from './abilities'
import { activeLuck, activePower } from './loot'
import { attackPowerOf } from './pet'
import { isTriple } from './reels'
import { rollOf } from './rng'
import type { Charm, CharmAbilityId, CharmBoonId, Pet, Strike } from './types'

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
    note = 'CHARM: first reel hit'
  }

  let hits = reels.filter(hit => hit).length

  if (abilities.has('fetch') && hits === 0) {
    reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}:fetch`) < chance) as [boolean, boolean, boolean]
    hits = reels.filter(hit => hit).length
    note = appendNote(note, 'CHARM: miss rerolled')
  }

  if (abilities.has('tease')) {
    const blank = reels.findIndex(hit => !hit)

    if (blank !== -1) {
      reels[blank] = rollOf(`${seed}:reel:${blank}:tease`) < chance
      hits = reels.filter(hit => hit).length
      note = appendNote(note, 'CHARM: one miss rerolled')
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

type OddsCharm = Pick<Charm, 'ability' | 'secondAbility' | 'boon' | 'luck'>

function multiplierOfHits(hits: number, abilities: ReadonlySet<CharmAbilityId>, boon: CharmBoonId | null): number {
  if (hits <= 0) return 0

  let multiplier = hits

  if (abilities.has('mark') && hits === 1) multiplier = 2
  if (abilities.has('jingle') && hits === 3) multiplier = 4
  if (boon === 'giant' && hits === 3) multiplier += 1
  if (boon === 'fury' && hits === 2) multiplier = 3

  return multiplier
}

const REEL_PATTERNS: readonly (readonly [number, number, number])[] = [
  [0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1],
  [1, 0, 0], [1, 0, 1], [1, 1, 0], [1, 1, 1],
]

function patternChance(pattern: readonly [number, number, number], chance: number): number {
  return pattern.reduce<number>((total, bit) => total * (bit === 1 ? chance : 1 - chance), 1)
}

function afterTease(
  reels: readonly boolean[],
  abilities: ReadonlySet<CharmAbilityId>,
  boon: CharmBoonId | null,
  chance: number,
): number {
  const hits = reels.filter(Boolean).length

  if (!abilities.has('tease')) return multiplierOfHits(hits, abilities, boon)

  const blank = reels.findIndex(hit => !hit)

  if (blank === -1) return multiplierOfHits(hits, abilities, boon)

  const next = [...reels]
  next[blank] = true

  return chance * multiplierOfHits(hits + 1, abilities, boon) + (1 - chance) * multiplierOfHits(hits, abilities, boon)
}

/**
 * The exact average damage multiplier of one spin for a charm, over every
 * coin-flip outcome. It mirrors strikeOf: Wild locks the first reel, Fetch
 * rerolls all three after a blank roll, Tease rerolls the first miss, then
 * Mark, Jingle, Giant and Fury change the payout. The preview uses it so the
 * player can compare a drop's real damage with the equipped charm and Fuse.
 */
export function expectedMultiplierOf(charm: OddsCharm | null): number {
  const abilities = new Set<CharmAbilityId>(charm === null ? [] : charmAbilitiesOf(charm))
  const boon = charm?.boon ?? null
  const chance = Math.min(REEL_LUCK_CAP, Math.max(0, REEL_BASE + (charm?.luck ?? 0)))
  let total = 0

  for (const pattern of REEL_PATTERNS) {
    const chanceOfPattern = patternChance(pattern, chance)
    const reels: boolean[] = [pattern[0] === 1, pattern[1] === 1, pattern[2] === 1]

    if (abilities.has('wild')) reels[0] = true

    const hits = reels.filter(Boolean).length

    if (abilities.has('fetch') && hits === 0) {
      for (const reroll of REEL_PATTERNS) {
        const rerolled: boolean[] = [reroll[0] === 1, reroll[1] === 1, reroll[2] === 1]
        total += chanceOfPattern * patternChance(reroll, chance) * afterTease(rerolled, abilities, boon, chance)
      }

      continue
    }

    total += chanceOfPattern * afterTease(reels, abilities, boon, chance)
  }

  return total
}

/** Expected damage of one spin at a given attack power. */
export function expectedSpinDamageOf(power: number, charm: OddsCharm | null): number {
  return power * expectedMultiplierOf(charm)
}
