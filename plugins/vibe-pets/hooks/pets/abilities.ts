import type { CharmAbilityId } from './types'

export type CharmAbility = {
  id: CharmAbilityId
  name: string
  rule: string
}

export const ABILITIES: Record<CharmAbilityId, CharmAbility> = {
  guard: { id: 'guard', name: 'Guard', rule: "a miss doesn't advance the escape counter" },
  jingle: { id: 'jingle', name: 'Jingle', rule: 'triples deal 4x' },
  fetch: { id: 'fetch', name: 'Fetch', rule: 'a miss rerolls all three reels once' },
  snack: { id: 'snack', name: 'Snack', rule: 'a miss gives +2 XP' },
  tease: { id: 'tease', name: 'Tease', rule: 'reroll one blank on every roll' },
  mark: { id: 'mark', name: 'Mark', rule: 'a single hit deals double' },
  lucky: { id: 'lucky', name: 'Lucky', rule: 'a triple buys one extra roll before escape' },
  wild: { id: 'wild', name: 'Wild', rule: 'the first reel is always a hit' },
}

export const CHARM_ABILITY_IDS = Object.keys(ABILITIES) as CharmAbilityId[]

const BASE_ABILITIES: Record<string, CharmAbilityId> = {
  Collar: 'guard',
  Bell: 'jingle',
  Toy: 'fetch',
  Treat: 'snack',
  Feather: 'tease',
  Tag: 'mark',
  Medallion: 'lucky',
  Bandana: 'wild',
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
