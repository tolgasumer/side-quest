import { abilityForBase, abilityOf } from './abilities'
import { hashOf, rollOf } from './rng'
import type { Charm, CharmStyle, Rarity } from './types'

const PREFIX = [
  'Rusty', 'Gleaming', 'Cracked', 'Ancient', 'Lucky', 'Vicious', 'Quiet', 'Radiant',
  'Mossy', 'Stormy', 'Hollow', 'Bright', 'Gilded', 'Wandering',
] as const

const MATERIAL = [
  'Iron', 'Ember', 'Frost', 'Moss', 'Storm', 'Moon', 'Ash', 'Tide', 'Copper', 'Glass',
  'Bone', 'Salt', 'Amber', 'Jade',
] as const

const BASE = [
  'Collar', 'Bell', 'Toy', 'Treat', 'Feather', 'Tag', 'Medallion', 'Bandana',
] as const

const SUFFIX = [
  'of Haste', 'of Grit', 'of the Fox', 'of Nine Lives', 'of the Ember', 'of the Tide',
  'of Quiet Steps', 'of the Long Night', 'of Small Mercies', 'of the Open Road',
] as const

const STYLES: readonly CharmStyle[] = ['heavy', 'precise', 'wild']
const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic']

export function styleOf(value: unknown): CharmStyle | null {
  return typeof value === 'string' && (STYLES as readonly string[]).includes(value) ? (value as CharmStyle) : null
}

/** The user-facing reel mark. The stored style stays stable for old saves. */
export const STYLE_LABELS: Record<CharmStyle, string> = {
  heavy: 'sword',
  precise: 'dagger',
  wild: 'spark',
}

export function styleLabelOf(style: CharmStyle): string {
  return STYLE_LABELS[style]
}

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
  const style = pick(STYLES, `${seed}:style`)
  const rolled = rarityOf(seed, guaranteed, luck)
  const rarity = rolled.rarity
  const base = pick(BASE, `${seed}:base`)
  const ability = abilityForBase(base)
  const name = `${pick(PREFIX, `${seed}:prefix`)} ${pick(MATERIAL, `${seed}:material`)} ${base} ${pick(SUFFIX, `${seed}:suffix`)}`
  const effect = Math.floor(rollOf(`${seed}:effect`) * 3)
  let power = 0
  let xp = 0
  let reelLuck = 0

  if (rarity === 'common') {
    if (effect === 0) power = 1
    else if (effect === 1) xp = 1
    else reelLuck = 0.05
  } else if (rarity === 'rare') {
    if (effect === 0) power = 2
    else if (effect === 1) xp = 2
    else reelLuck = 0.1
  } else if (rarity === 'epic') {
    if (effect === 0) {
      power = 2
      xp = 1
    } else if (effect === 1) {
      power = 2
      reelLuck = 0.1
    } else {
      xp = 2
      reelLuck = 0.1
    }
  } else if (effect === 0) {
    power = 3
    reelLuck = 0.15
  } else if (effect === 1) {
    power = 3
    xp = 2
  } else {
    power = 2
    xp = 2
    reelLuck = 0.15
  }

  return {
    id: hashOf(seed).toString(36),
    name,
    style,
    ability,
    rarity,
    power,
    xp,
    luck: reelLuck,
    dropChance: rolled.chance,
  }
}

export type CharmStats = Pick<Charm, 'power' | 'xp' | 'luck'>
export type CharmCompare = CharmStats & Pick<Charm, 'ability'>
export type CharmVerdict = 'first' | 'upgrade' | 'sidegrade' | 'downgrade' | 'same'

/** Strictly better, strictly worse, or a real comparison to make. */
export function charmVerdictOf(drop: CharmStats, equipped: CharmStats | null): CharmVerdict {
  if (equipped === null) return 'first'

  const power = drop.power - equipped.power
  const xp = drop.xp - equipped.xp
  const luck = Math.round((drop.luck - equipped.luck) * 100)

  if (power === 0 && xp === 0 && luck === 0) return 'same'
  if (power >= 0 && xp >= 0 && luck >= 0) return 'upgrade'
  if (power <= 0 && xp <= 0 && luck <= 0) return 'downgrade'

  return 'sidegrade'
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : `${value}`
}

/** A compact verdict with only the stat changes that matter. */
export function charmVerdictText(drop: CharmCompare, equipped: CharmCompare | null): string {
  const verdict = charmVerdictOf(drop, equipped)
  const ability = abilityOf(drop.ability)

  if (verdict === 'first') return 'FIRST CHARM'

  const deltas: string[] = []
  const power = drop.power - (equipped?.power ?? 0)
  const xp = drop.xp - (equipped?.xp ?? 0)
  const luck = Math.round((drop.luck - (equipped?.luck ?? 0)) * 100)

  if (power !== 0) deltas.push(`${signed(power)} power`)
  if (xp !== 0) deltas.push(`${signed(xp)} XP`)
  if (luck !== 0) deltas.push(`${signed(luck)}% hit chance`)

  const newAbility = equipped !== null && drop.ability !== equipped.ability

  if (newAbility) {
    return `NEW ABILITY · ${ability.name}${deltas.length === 0 ? '' : ` · ${deltas.join(' · ')}`}`
  }

  if (verdict === 'same') return 'SAME STATS'

  const label = verdict === 'sidegrade' ? 'MIXED' : verdict.toUpperCase()

  return `${label}${deltas.length === 0 ? '' : ` · ${deltas.join(' · ')}`}`
}

export function charmEffectText(charm: CharmStats, withLuck = true): string {
  const parts: string[] = []
  const luck = charm.luck ?? 0

  if (charm.power > 0) parts.push(`+${charm.power} power`)
  if (charm.xp > 0) parts.push(`+${charm.xp} work XP`)
  if (withLuck && luck > 0) parts.push(`+${Math.round(luck * 100)}% hit chance`)

  return parts.join(' · ')
}

export function activePower(charm: Charm | null): number {
  return charm?.power ?? 0
}

export function activeXp(charm: Charm | null): number {
  return charm?.xp ?? 0
}

export function activeLuck(charm: Charm | null): number {
  return charm?.luck ?? 0
}

/** Permanent pet power gained by fusing a duplicate or unwanted charm. */
export const FUSE_POWER: Record<Rarity, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  mythic: 5,
}

export function fusePowerOf(rarity: Rarity): number {
  return FUSE_POWER[rarity] ?? FUSE_POWER.common
}

export function fuseTextOf(rarity: Rarity): string {
  return `FUSE +${fusePowerOf(rarity)} power`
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
