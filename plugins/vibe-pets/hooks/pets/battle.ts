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
  // The trailing :roll keeps each reel's hash independent of its neighbours.
  let reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}:roll`) < chance) as [boolean, boolean, boolean]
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

export type SpinOddsCharm = Pick<Charm, 'ability' | 'secondAbility' | 'boon' | 'luck'>

/** One possible spin result: damage in units of power and whether it counts. */
export type SpinOutcome = {
  multiplier: number
  counted: boolean
  probability: number
}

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

function chanceOfCharm(charm: SpinOddsCharm | null): number {
  return Math.min(REEL_LUCK_CAP, Math.max(0, REEL_BASE + (charm?.luck ?? 0)))
}

/**
 * Every possible spin result, grouped by damage multiplier and whether the
 * spin counts toward escape. It mirrors strikeOf: Wild locks the first reel,
 * Fetch rerolls all three after a blank roll, Tease rerolls the first miss,
 * then Mark, Jingle, Giant and Fury set the payout. Guard misses and Lucky
 * triples do not count. Both the average-spin preview and the win-chance
 * forecast read this table, so they always agree with the fight rules.
 */
export function spinOutcomesOf(charm: SpinOddsCharm | null): SpinOutcome[] {
  const abilities = new Set<CharmAbilityId>(charm === null ? [] : charmAbilitiesOf(charm))
  const boon = charm?.boon ?? null
  const chance = chanceOfCharm(charm)
  const totals = new Map<string, SpinOutcome>()

  const add = (reels: readonly boolean[], probability: number): void => {
    const hits = reels.filter(Boolean).length
    const multiplier = multiplierOfHits(hits, abilities, boon)
    const counted = !((abilities.has('guard') && hits === 0) || (abilities.has('lucky') && hits === 3))
    const key = `${multiplier}:${counted ? 1 : 0}`
    const prior = totals.get(key)

    if (prior === undefined) {
      totals.set(key, { multiplier, counted, probability })
    } else {
      prior.probability += probability
    }
  }

  const addAfterTease = (reels: readonly boolean[], probability: number): void => {
    const blank = abilities.has('tease') ? reels.findIndex(hit => !hit) : -1

    if (blank === -1) {
      add(reels, probability)

      return
    }

    const next = [...reels]
    next[blank] = true
    add(next, probability * chance)
    add(reels, probability * (1 - chance))
  }

  for (const pattern of REEL_PATTERNS) {
    const chanceOfPattern = patternChance(pattern, chance)
    const reels: boolean[] = [pattern[0] === 1, pattern[1] === 1, pattern[2] === 1]

    if (abilities.has('wild')) reels[0] = true

    const hits = reels.filter(Boolean).length

    if (abilities.has('fetch') && hits === 0) {
      for (const reroll of REEL_PATTERNS) {
        const rerolled: boolean[] = [reroll[0] === 1, reroll[1] === 1, reroll[2] === 1]
        addAfterTease(rerolled, chanceOfPattern * patternChance(reroll, chance))
      }

      continue
    }

    addAfterTease(reels, chanceOfPattern)
  }

  return [...totals.values()]
}

/** The exact average damage multiplier of one spin for a charm. */
export function expectedMultiplierOf(charm: SpinOddsCharm | null): number {
  return spinOutcomesOf(charm).reduce((total, outcome) => total + outcome.probability * outcome.multiplier, 0)
}

/** Expected damage of one spin at a given attack power. */
export function expectedSpinDamageOf(power: number, charm: SpinOddsCharm | null): number {
  return power * expectedMultiplierOf(charm)
}
