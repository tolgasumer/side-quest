import { CLASS_ORDER } from './classes'
import { hashOf, rollOf } from './rng'
import type { Charm, ClassName, Rarity } from './types'

const PREFIX = [
  'Rusty', 'Gleaming', 'Cracked', 'Ancient', 'Lucky', 'Vicious', 'Quiet', 'Radiant',
  'Mossy', 'Stormy', 'Hollow', 'Bright', 'Gilded', 'Wandering',
] as const

const MATERIAL = [
  'Iron', 'Ember', 'Frost', 'Moss', 'Storm', 'Moon', 'Ash', 'Tide', 'Copper', 'Glass',
  'Bone', 'Salt', 'Amber', 'Verdigris',
] as const

const BASES: Record<ClassName, readonly string[]> = {
  Warrior: ['Blade', 'Axe', 'Charm', 'Gauntlet'],
  Rogue: ['Dagger', 'Boots', 'Cloak', 'Needle'],
  Mage: ['Staff', 'Orb', 'Ring', 'Tome'],
}

const SUFFIX = [
  'of Haste', 'of Grit', 'of the Fox', 'of Nine Lives', 'of the Ember', 'of the Tide',
  'of Quiet Steps', 'of the Long Night', 'of Small Mercies', 'of the Open Road',
] as const

const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic']

function pick<T>(list: readonly T[], seed: string): T {
  return list[Math.floor(rollOf(seed) * list.length)] ?? (list[0] as T)
}

function rarityOf(seed: string, guaranteed: boolean): Rarity {
  const roll = rollOf(`${seed}:rarity`)

  if (guaranteed) return roll < 0.7 ? 'rare' : 'epic'
  if (roll < 0.7) return 'common'
  if (roll < 0.95) return 'rare'

  return 'epic'
}

/**
 * A procedural charm. The same seed always gives the same item, so a turn can be
 * replayed and the share card can carry the exact drop.
 */
export function charmOf(seed: string, guaranteed = false): Charm {
  const className = pick(CLASS_ORDER, `${seed}:class`)
  const rarity = rarityOf(seed, guaranteed)
  const base = pick(BASES[className], `${seed}:base`)
  const name = `${pick(PREFIX, `${seed}:prefix`)} ${pick(MATERIAL, `${seed}:material`)} ${base} ${pick(SUFFIX, `${seed}:suffix`)}`
  const effect = Math.floor(rollOf(`${seed}:effect`) * 3)
  let power = 0
  let xp = 0
  let tie = false

  if (rarity === 'common') {
    if (effect === 0) power = 1
    else if (effect === 1) xp = 1
    else tie = true
  } else if (rarity === 'rare') {
    if (effect === 0) power = 2
    else if (effect === 1) xp = 2
    else { power = 1; tie = true }
  } else if (effect === 0) {
    power = 2
    xp = 1
  } else if (effect === 1) {
    power = 2
    tie = true
  } else {
    xp = 2
    tie = true
  }

  return {
    id: hashOf(seed).toString(36),
    name,
    className,
    rarity,
    power,
    xp,
    tie,
  }
}

export function charmEffectText(charm: Charm): string {
  const parts: string[] = []

  if (charm.power > 0) parts.push(`+${charm.power} power`)
  if (charm.xp > 0) parts.push(`+${charm.xp} XP on wins`)
  if (charm.tie) parts.push('wins ties')

  return parts.join(' · ')
}

export function activePower(charm: Charm | null, className: ClassName): number {
  return charm !== null && charm.className === className ? charm.power : 0
}

export function activeXp(charm: Charm | null, className: ClassName): number {
  return charm !== null && charm.className === className ? charm.xp : 0
}

export function activeTie(charm: Charm | null, className: ClassName): boolean {
  return charm !== null && charm.className === className && charm.tie
}

/** A readable label for the rarity. */
export function rarityLabel(rarity: Rarity): string {
  return RARITIES.includes(rarity) ? rarity : 'common'
}
