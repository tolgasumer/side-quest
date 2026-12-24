import type { Charm, CharmAbilityId, CharmBoonId } from './types'

export type CharmAbility = {
  id: CharmAbilityId
  name: string
  rule: string
}

export type CharmBoon = {
  id: CharmBoonId
  name: string
  rule: string
}

export const ABILITIES: Record<CharmAbilityId, CharmAbility> = {
  guard: { id: 'guard', name: 'Guard', rule: "a missed spin doesn't count toward escape" },
  jingle: { id: 'jingle', name: 'Jingle', rule: 'triples deal 4x damage' },
  fetch: { id: 'fetch', name: 'Fetch', rule: 'after a miss, spin all three reels again once' },
  snack: { id: 'snack', name: 'Snack', rule: 'every missed spin gives +2 XP' },
  tease: { id: 'tease', name: 'Tease', rule: 'one missed reel gets a second chance every spin' },
  mark: { id: 'mark', name: 'Mark', rule: 'a single hit deals double damage' },
  lucky: { id: 'lucky', name: 'Lucky', rule: 'a triple gives one extra spin before escape' },
  wild: { id: 'wild', name: 'Wild', rule: 'the first reel is always a hit' },
}

export const CHARM_ABILITY_IDS = Object.keys(ABILITIES) as CharmAbilityId[]

export const BOONS: Record<CharmBoonId, CharmBoon> = {
  fury: { id: 'fury', name: 'Fury', rule: 'two hits deal 3x damage instead of 2x' },
  giant: { id: 'giant', name: 'Giant', rule: 'triples deal +1x damage' },
  bounty: { id: 'bounty', name: 'Bounty', rule: 'fuses for +2 extra power' },
}

export const CHARM_BOON_IDS = Object.keys(BOONS) as CharmBoonId[]

const BASE_ABILITIES: Record<string, CharmAbilityId> = {
  Collar: 'guard',
  Harness: 'guard',
  Bell: 'jingle',
  Rattle: 'jingle',
  Toy: 'fetch',
  Ball: 'fetch',
  Treat: 'snack',
  Biscuit: 'snack',
  Feather: 'tease',
  Ribbon: 'tease',
  Tag: 'mark',
  Badge: 'mark',
  Medallion: 'lucky',
  Clover: 'lucky',
  Bandana: 'wild',
  Sock: 'wild',
  Charm: 'lucky',
  Whisker: 'wild',
}

export function abilityIdOf(value: unknown): CharmAbilityId | null {
  return typeof value === 'string' && (CHARM_ABILITY_IDS as readonly string[]).includes(value)
    ? (value as CharmAbilityId)
    : null
}

export function abilityForBase(base: string): CharmAbilityId {
  return BASE_ABILITIES[base] ?? 'guard'
}

/** Old charms have no saved ability; infer it from the accessory in the name. */
export function abilityFromName(name: string): CharmAbilityId {
  for (const [base, ability] of Object.entries(BASE_ABILITIES)) {
    if (name.includes(base)) return ability
  }

  return 'guard'
}

export function abilityOf(id: CharmAbilityId): CharmAbility {
  return ABILITIES[id]
}

export function boonIdOf(value: unknown): CharmBoonId | null {
  return typeof value === 'string' && (CHARM_BOON_IDS as readonly string[]).includes(value)
    ? (value as CharmBoonId)
    : null
}

export function boonOf(id: CharmBoonId): CharmBoon {
  return BOONS[id]
}

/** Every rule a charm carries, primary ability first. */
export function charmAbilitiesOf(charm: Pick<Charm, 'ability' | 'secondAbility'>): CharmAbilityId[] {
  return charm.secondAbility !== null && charm.secondAbility !== charm.ability
    ? [charm.ability, charm.secondAbility]
    : [charm.ability]
}

export function charmAbilityTextOf(charm: Pick<Charm, 'ability' | 'secondAbility'>): string {
  return charmAbilitiesOf(charm).map(id => abilityOf(id).name).join(' + ')
}

export function charmBoonTextOf(charm: Pick<Charm, 'boon'>): string {
  return charm.boon === null ? '' : boonOf(charm.boon).name
}
