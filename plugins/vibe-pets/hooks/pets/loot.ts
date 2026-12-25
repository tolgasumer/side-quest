import {
  abilityForBase,
  boonOf,
  CHARM_ABILITY_IDS,
  CHARM_BOON_IDS,
  charmAbilitiesOf,
  charmAbilityTextOf,
} from './abilities'
import { hashOf, rollOf } from './rng'
import type { Charm, CharmAbilityId, CharmStyle, Rarity } from './types'

const MATERIAL = [
  'Iron', 'Ember', 'Frost', 'Moss', 'Storm', 'Moon', 'Ash', 'Tide', 'Copper', 'Glass',
  'Bone', 'Salt', 'Amber', 'Jade', 'Silver', 'Velvet', 'Coral', 'Opal', 'Bronze', 'Clay',
] as const

const BASE = [
  'Collar', 'Harness', 'Bell', 'Rattle', 'Toy', 'Ball', 'Treat', 'Biscuit',
  'Feather', 'Ribbon', 'Tag', 'Badge', 'Medallion', 'Clover', 'Bandana', 'Sock',
] as const

const STYLES: readonly CharmStyle[] = ['heavy', 'precise', 'wild']
const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic']

const AFFIX_KINDS = ['power', 'xp', 'luck'] as const
type AffixKind = (typeof AFFIX_KINDS)[number]
type Affix = { kind: AffixKind; value: number }

const AFFIX_COUNT: Record<Rarity, number> = { common: 1, rare: 2, epic: 2, mythic: 3 }

const AFFIX_VALUES: Record<Rarity, Record<AffixKind, number>> = {
  common: { power: 1, xp: 1, luck: 0.05 },
  rare: { power: 2, xp: 1, luck: 0.05 },
  epic: { power: 2, xp: 2, luck: 0.1 },
  mythic: { power: 3, xp: 2, luck: 0.15 },
}

const PREFIX_WORDS: Record<AffixKind, Record<number, string>> = {
  power: { 1: 'Sturdy', 2: 'Strong', 3: 'Mighty' },
  xp: { 1: 'Curious', 2: 'Wise' },
  luck: { 5: 'Keen', 10: 'Sharp', 15: 'Eagle' },
}

const SUFFIX_WORDS: Record<AffixKind, Record<number, string>> = {
  power: { 1: 'of Grit', 2: 'of Strength', 3: 'of the Bear' },
  xp: { 1: 'of Learning', 2: 'of Wisdom' },
  luck: { 5: 'of the Fox', 10: 'of Nine Lives', 15: 'of the Star' },
}

const SECOND_ABILITY_SKIP = new Set(['fetch|wild', 'wild|fetch'])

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

export const MYTHIC_CHANCE = 0.001
export const ELITE_MYTHIC_CHANCE = 0.002
export const FIRST_MYTHIC_CHANCE = 0.001
export const CHAMPION_MYTHIC_CHANCE = 0.1

export const MAX_CHARM_LUCK = 0.25

type RarityMode = 'normal' | 'first' | 'elite' | 'champion'
type RarityRoll = { rarity: Rarity; chance: number }

function pick<T>(list: readonly T[], seed: string): T {
  return list[Math.floor(rollOf(seed) * list.length)] ?? (list[0] as T)
}

function rarityOf(seed: string, mode: RarityMode, luck = 0): RarityRoll {
  const safeLuck = Math.min(0.25, Math.max(0, luck))
  const roll = rollOf(`${seed}:rarity`)

  if (mode === 'champion') {
    const mythic = CHAMPION_MYTHIC_CHANCE
    const epic = 0.65 + safeLuck * 0.25
    const rare = 1 - mythic - epic

    if (roll < mythic) return { rarity: 'mythic', chance: mythic }
    if (roll < mythic + epic) return { rarity: 'epic', chance: epic }

    return { rarity: 'rare', chance: rare }
  }

  if (mode === 'first' || mode === 'elite') {
    const mythic = mode === 'elite' ? ELITE_MYTHIC_CHANCE : FIRST_MYTHIC_CHANCE
    const epic = (mode === 'elite' ? 0.2 : 0.15) + safeLuck * 0.4
    const rare = 1 - mythic - epic

    if (roll < mythic) return { rarity: 'mythic', chance: mythic }
    if (roll < mythic + epic) return { rarity: 'epic', chance: epic }

    return { rarity: 'rare', chance: rare }
  }

  const mythic = MYTHIC_CHANCE
  const epic = 0.07 + safeLuck * 0.2
  const rare = 0.22 + safeLuck * 0.4
  const common = 1 - mythic - epic - rare

  if (roll < mythic) return { rarity: 'mythic', chance: mythic }
  if (roll < mythic + epic) return { rarity: 'epic', chance: epic }
  if (roll < mythic + epic + rare) return { rarity: 'rare', chance: rare }

  return { rarity: 'common', chance: common }
}

function affixKindsOf(seed: string, count: number): AffixKind[] {
  return AFFIX_KINDS
    .map((kind, index) => ({ kind, index, roll: rollOf(`${seed}:affix:${index}`) }))
    .sort((a, b) => a.roll - b.roll || a.index - b.index)
    .slice(0, count)
    .map(entry => entry.kind)
}

function statKeyOf(value: number): number {
  return value < 1 ? Math.round(value * 100) : value
}

function prefixWordOf(affix: Affix): string {
  return PREFIX_WORDS[affix.kind][statKeyOf(affix.value)] ?? ''
}

function suffixWordOf(affix: Affix): string {
  return SUFFIX_WORDS[affix.kind][statKeyOf(affix.value)] ?? ''
}

function secondAbilityFor(ability: CharmAbilityId, seed: string): CharmAbilityId {
  const pool = CHARM_ABILITY_IDS.filter(id => id !== ability && !SECOND_ABILITY_SKIP.has(`${ability}|${id}`))

  return pick(pool, `${seed}:second-ability`)
}

function buildCharm(seed: string, rarity: Rarity, tier: number, dropChance: number, redrawn = false): Charm {
  const style = pick(STYLES, `${seed}:style`)
  const base = pick(BASE, `${seed}:base`)
  const ability = abilityForBase(base)
  const secondAbility = rarity === 'epic' || rarity === 'mythic' ? secondAbilityFor(ability, seed) : null
  const boon = rarity === 'mythic' ? pick(CHARM_BOON_IDS, `${seed}:boon`) : null
  const baseAffixes: Affix[] = affixKindsOf(seed, AFFIX_COUNT[rarity]).map(kind => ({
    kind,
    value: AFFIX_VALUES[rarity][kind],
  }))
  const firstAffix = baseAffixes[0]
  const secondAffix = baseAffixes[1]
  const usePrefix = baseAffixes.length >= 2 || rollOf(`${seed}:affix:side`) < 0.5
  const prefixWord = firstAffix !== undefined && usePrefix ? prefixWordOf(firstAffix) : ''
  const suffixAffix = baseAffixes.length >= 2 ? secondAffix : firstAffix
  const suffixWord = (!usePrefix || baseAffixes.length >= 2) && suffixAffix !== undefined ? suffixWordOf(suffixAffix) : ''
  const material = pick(MATERIAL, `${seed}:material`)
  const head = prefixWord === '' ? '' : `${prefixWord} `
  const tail = suffixWord === '' ? '' : ` ${suffixWord}`
  const name = `${head}${material} ${base}${tail}`
  const basePower = baseAffixes.find(affix => affix.kind === 'power')?.value ?? 0
  const baseXp = baseAffixes.find(affix => affix.kind === 'xp')?.value ?? 0
  const baseLuck = baseAffixes.find(affix => affix.kind === 'luck')?.value ?? 0

  return {
    id: hashOf(seed).toString(36),
    name,
    style,
    ability,
    secondAbility,
    boon,
    rarity,
    tier,
    power: basePower > 0 ? basePower + tier - 1 : 0,
    xp: baseXp,
    luck: baseLuck > 0 ? Math.min(MAX_CHARM_LUCK, Number((baseLuck + (tier - 1) * 0.01).toFixed(2))) : 0,
    dropChance,
    ...(redrawn ? { redrawn: true } : {}),
  }
}

/**
 * A random charm. The same seed always gives the same item, so a turn can be
 * replayed and the share card can carry the exact drop. Higher rarities add
 * real affixes, then a second ability, then a mythic boon. Higher boss cycles
 * raise the charm tier and gently scale its stats and fuse value.
 */
export function charmOf(
  seed: string,
  guaranteed = false,
  luck = 0,
  tier = 1,
  champion = false,
  first = false,
): Charm {
  const safeTier = Number.isFinite(tier) ? Math.max(1, Math.floor(tier)) : 1
  const mode: RarityMode = champion ? 'champion' : first ? 'first' : guaranteed ? 'elite' : 'normal'
  const rolled = rarityOf(seed, mode, luck)

  return buildCharm(seed, rolled.rarity, safeTier, rolled.chance)
}

/** True when a redraw would hand back the exact same charm. */
function sameCharmAs(previous: Charm, next: Charm): boolean {
  return previous.name === next.name
    && previous.style === next.style
    && previous.ability === next.ability
    && previous.secondAbility === next.secondAbility
    && previous.boon === next.boon
    && previous.power === next.power
    && previous.xp === next.xp
    && previous.luck === next.luck
}

/**
 * One redraw: a fresh charm of the same rarity and cycle, marked as redrawn.
 * The seed is deterministic, so a turn can replay the same swap, and a
 * fallback attempt keeps the new charm from being a twin of the old one.
 */
export function redrawCharmOf(previous: Charm, seed: string): Charm {
  const safeTier = Number.isFinite(previous.tier) ? Math.max(1, Math.floor(previous.tier)) : 1
  let next = buildCharm(seed, previous.rarity, safeTier, previous.dropChance, true)

  for (let attempt = 1; attempt < 8 && sameCharmAs(previous, next); attempt += 1) {
    next = buildCharm(`${seed}:${attempt}`, previous.rarity, safeTier, previous.dropChance, true)
  }

  return next
}

export type CharmStats = Pick<Charm, 'power' | 'xp' | 'luck'>
export type CharmRules = Pick<Charm, 'ability' | 'secondAbility' | 'boon'>
export type CharmCompare = CharmStats & CharmRules
export type CharmVerdict = 'first' | 'upgrade' | 'sidegrade' | 'downgrade' | 'same'

/** Compare the stats only. Rule changes are listed separately beside the verdict. */
export function charmVerdictOf(drop: CharmCompare, equipped: CharmCompare | null): CharmVerdict {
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

function abilityKeyOf(charm: Pick<Charm, 'ability' | 'secondAbility'>): string {
  return [...charmAbilitiesOf(charm)].sort().join('|')
}

/** A compact comparison with the rules and only the stat changes that matter. */
export function charmVerdictText(drop: CharmCompare, equipped: CharmCompare | null): string {
  const verdict = charmVerdictOf(drop, equipped)

  if (verdict === 'first') return 'FIRST CHARM'

  const deltas: string[] = []
  const power = drop.power - (equipped?.power ?? 0)
  const xp = drop.xp - (equipped?.xp ?? 0)
  const luck = Math.round((drop.luck - (equipped?.luck ?? 0)) * 100)

  if (power !== 0) deltas.push(`${signed(power)} power`)
  if (xp !== 0) deltas.push(`${signed(xp)} XP`)
  if (luck !== 0) deltas.push(`${signed(luck)}% hit chance`)

  const newAbility = equipped !== null && abilityKeyOf(drop) !== abilityKeyOf(equipped)
  const newBoon = equipped !== null && drop.boon !== equipped.boon

  if (!newAbility && !newBoon) {
    return `${VERDICT_LABELS[verdict]}${deltas.length === 0 ? '' : ` · ${deltas.join(' · ')}`}`
  }

  const parts: string[] = []

  if (newAbility) parts.push(`NEW ABILITY · ${charmAbilityTextOf(drop)}`)
  if (newBoon) parts.push(drop.boon === null ? 'NO BOON' : `BOON · ${boonOf(drop.boon).name}`)

  return [...parts, ...deltas].join(' · ')
}

export type StatDelta = {
  kind: 'power' | 'xp' | 'luck'
  value: number
  text: string
}

export type CharmChange = {
  verdict: CharmVerdict
  label: string
  deltas: StatDelta[]
  deltaText: string
  abilityChange: string | null
  boonChange: string | null
}

const VERDICT_LABELS: Record<CharmVerdict, string> = {
  first: 'FIRST CHARM',
  upgrade: 'BETTER STATS',
  sidegrade: 'MIXED STATS',
  downgrade: 'WEAKER STATS',
  same: 'SAME STATS',
}

/** Only the stats that move, so a compare line stays short. */
export function charmStatDeltasOf(drop: CharmCompare, equipped: CharmCompare | null): StatDelta[] {
  if (equipped === null) return []

  const deltas: StatDelta[] = []
  const power = drop.power - equipped.power
  const xp = drop.xp - equipped.xp
  const luck = Math.round((drop.luck - equipped.luck) * 100)

  if (power !== 0) deltas.push({ kind: 'power', value: power, text: `${signed(power)} power` })
  if (xp !== 0) deltas.push({ kind: 'xp', value: xp, text: `${signed(xp)} XP` })
  if (luck !== 0) deltas.push({ kind: 'luck', value: luck, text: `${signed(luck)}% hit chance` })

  return deltas
}

/** A structured compare for panes and cards: verdict, stat moves and rule changes. */
export function charmChangeOf(drop: CharmCompare, equipped: CharmCompare | null): CharmChange {
  const verdict = charmVerdictOf(drop, equipped)
  const deltas = charmStatDeltasOf(drop, equipped)
  const abilityChanged = equipped !== null && abilityKeyOf(drop) !== abilityKeyOf(equipped)
  const boonChanged = equipped !== null && drop.boon !== equipped.boon

  return {
    verdict,
    label: VERDICT_LABELS[verdict],
    deltas,
    deltaText: deltas.map(delta => delta.text).join(' · '),
    abilityChange: abilityChanged ? `NEW ABILITY · ${charmAbilityTextOf(drop)}` : null,
    boonChange: boonChanged ? (drop.boon === null ? 'NO BOON' : `BOON · ${boonOf(drop.boon).name}`) : null,
  }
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
  rare: 1,
  epic: 2,
  mythic: 3,
}

export function fusePowerOf(rarity: Rarity, tier = 1): number {
  const safeTier = Number.isFinite(tier) ? Math.max(1, Math.floor(tier)) : 1

  return (FUSE_POWER[rarity] ?? FUSE_POWER.common) + Math.floor((safeTier - 1) / 2)
}

/** Bounty adds +2 fuse power on top of the rarity and tier value. */
export function fuseValueOf(charm: Pick<Charm, 'rarity' | 'boon' | 'tier'>): number {
  return fusePowerOf(charm.rarity, charm.tier) + (charm.boon === 'bounty' ? 2 : 0)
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
