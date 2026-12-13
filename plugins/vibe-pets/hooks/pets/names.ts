import { hashOf } from './rng'
import type { Owned, Species } from './types'

/** The longest nickname the band, the guide and the card can all show comfortably. */
export const NICKNAME_MAX = 16

/**
 * Trims a name and drops control characters. An empty result clears the
 * nickname; the species name comes back as the fallback.
 */
export function cleanNickname(value: unknown): string {
  if (typeof value !== 'string') return ''

  return [...value
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')]
    .slice(0, NICKNAME_MAX)
    .join('')
}

/** The name a pet answers to: the nickname when one is set, else the species name. */
export function petNameOf(owned: Owned, species: Species): string {
  return owned.nickname ?? species.name
}

/** The full title, such as "Mochi the Patient". The seeded title survives a rename. */
export function petTitleOf(owned: Owned, species: Species): string {
  return titledName(petNameOf(owned, species), owned.genomeSeed)
}

/**
 * A pet's epithet is seeded from its genome, so the same creature keeps
 * the same personality across sessions and machines without a name field.
 */
export const EPITHETS: readonly string[] = [
  'the Patient',
  'the Nocturnal',
  'the Sleepy',
  'the Sunny',
  'the Gentle',
  'the Flaky',
  'the Mercurial',
  'the Methodical',
  'the Curious',
  'the Quiet',
  'the Ambitious',
  'the Punctual',
  'the Stubborn',
  'the Luminous',
  'the Cautious',
  'the Dreamy',
  'the Half-Asleep',
  'the Victorious',
  'the Bouncy',
  'the Cozy',
]

export function epithetOf(seed: string): string {
  return EPITHETS[hashOf(`epithet:${seed}`) % EPITHETS.length] ?? 'the Curious'
}

/** The full title a familiar answers to, such as "Nib the Patient". */
export function titledName(name: string, seed: string): string {
  return `${name} ${epithetOf(seed)}`
}
