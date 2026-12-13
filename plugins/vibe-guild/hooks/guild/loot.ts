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

const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic']

export const MYTHIC_CHANCE = 0.00007
export const ELITE_MYTHIC_CHANCE = 0.0005

type RarityRoll = { rarity: Rarity; chance: number }

function pick<T>(list: readonly T[], seed: string): T {
  return list[Math.floor(rollOf(seed) * list.length)] ?? (list[0] as T)
}

function rarityOf(seed: string, guaranteed: boolean, luck = 0): RarityRoll {
  const safeLuck = Math.min(0.25, Math.max(0, luck))
  const roll = rollOf(`${seed}:rarity`)

  if (guaranteed) {
    const mythic = ELITE_MYTHIC_CHANCE
    const epic = 0.3 + safeLuck * 0.4
    const rare = 1 - mythic - epic

    if (roll < mythic) return { rarity: 'mythic', chance: mythic }
    if (roll < mythic + epic) return { rarity: 'epic', chance: epic }

    return { rarity: 'rare', chance: rare }
  }

  const mythic = MYTHIC_CHANCE
  const epic = 0.1 + safeLuck * 0.2
  const rare = 0.25 + safeLuck * 0.4
  const common = 1 - mythic - epic - rare

  if (roll < mythic) return { rarity: 'mythic', chance: mythic }
  if (roll < mythic + epic) return { rarity: 'epic', chance: epic }
  if (roll < mythic + epic + rare) return { rarity: 'rare', chance: rare }

  return { rarity: 'common', chance: common }
}

/**
 * A procedural charm. The same seed always gives the same item, so a turn can be
 * replayed and the share card can carry the exact drop.
 */
export function charmOf(seed: string, guaranteed = false, luck = 0): Charm {
  const className = pick(CLASS_ORDER, `${seed}:class`)
  const rolled = rarityOf(seed, guaranteed, luck)
  const rarity = rolled.rarity
  const base = pick(BASES[className], `${seed}:base`)
  const name = `${pick(PREFIX, `${seed}:prefix`)} ${pick(MATERIAL, `${seed}:material`)} ${base} ${pick(SUFFIX, `${seed}:suffix`)}`
  const effect = Math.floor(rollOf(`${seed}:effect`) * 4)
  let power = 0
  let xp = 0
  let tie = false
  let reelLuck = 0

  if (rarity === 'common') {
    if (effect === 0) power = 1
    else if (effect === 1) xp = 1
    else if (effect === 2) tie = true
    else reelLuck = 0.05
  } else if (rarity === 'rare') {
    if (effect === 0) power = 2
    else if (effect === 1) xp = 2
    else if (effect === 2) {
      power = 1
      tie = true
    } else {
      power = 1
      reelLuck = 0.1
    }
  } else if (rarity === 'epic') {
    if (effect === 0) {
      power = 2
      xp = 1
    } else if (effect === 1) {
      power = 2
      tie = true
    } else if (effect === 2) {
      xp = 2
      tie = true
    } else {
      power = 2
      reelLuck = 0.15
    }
  } else if (effect === 0) {
    power = 3
    reelLuck = 0.15
  } else if (effect === 1) {
    power = 3
    tie = true
  } else if (effect === 2) {
    power = 2
    xp = 2
    tie = true
  } else {
    power = 2
    xp = 2
    reelLuck = 0.2
  }

  // A Rogue already wins exact ties, so a tie affix would be dead. Turn it
  // into reel luck instead of handing out a blank effect.
  if (className === 'Rogue' && tie) {
    tie = false
    reelLuck = rarity === 'common' ? 0.05 : 0.1
  }

  return {
    id: hashOf(seed).toString(36),
    name,
    className,
    rarity,
    power,
    xp,
    tie,
    luck: reelLuck,
    dropChance: rolled.chance,
  }
}

export function charmEffectText(charm: Charm, withLuck = true): string {
  const parts: string[] = []
  const luck = charm.luck ?? 0

  if (charm.power > 0) parts.push(`+${charm.power} power`)
  if (charm.xp > 0) parts.push(`+${charm.xp} XP on wins`)
  if (withLuck && luck > 0) parts.push(`+${Math.round(luck * 100)}% reel odds`)
  if (charm.tie) parts.push('wins ties')

  return parts.join(' · ')
}

export function activePower(charm: Charm | null, className: ClassName): number {
  return charm !== null && charm.className === className ? charm.power : 0
}

export function activeXp(charm: Charm | null, className: ClassName): number {
  return charm !== null && charm.className === className ? charm.xp : 0
}

export function activeLuck(charm: Charm | null, className: ClassName): number {
  return charm !== null && charm.className === className ? (charm.luck ?? 0) : 0
}

export function activeTie(charm: Charm | null, className: ClassName): boolean {
  return charm !== null && charm.className === className && charm.tie
}

/** A readable label for the rarity. */
export function rarityLabel(rarity: Rarity): string {
  return RARITIES.includes(rarity) ? rarity : 'common'
}

/** A compact percentage for a table chance. */
export function chanceText(chance: number): string {
  if (!Number.isFinite(chance) || chance <= 0) return '0%'

  const percent = Math.min(100, chance * 100)

  if (percent < 0.1) return `${parseFloat(percent.toFixed(3))}%`
  if (percent < 10) return `${parseFloat(percent.toFixed(2))}%`

  return `${parseFloat(percent.toFixed(1))}%`
}

/** The same chance as a one-in-N flex line. */
export function oneInText(chance: number): string {
  if (!Number.isFinite(chance) || chance <= 0 || chance > 1) return ''

  const oneIn = Math.round(1 / chance).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')

  return `1 in ${oneIn}`
}
