import { hashOf } from './rng'

/**
 * A patchling's epithet is seeded from its genome, so the same creature keeps
 * the same personality across sessions and machines without a name field.
 */
const EPITHETS: readonly string[] = [
  'the Patient',
  'the Nocturnal',
  'the Semicolon-Eater',
  'the Unmerged',
  'the Well-Tested',
  'the Flaky',
  'the Mercurial',
  'the Methodical',
  'the Caffeinated',
  'the Rebased',
  'the Curious',
  'the Quiet',
  'the Ambitious',
  'the Punctual',
  'the Stubborn',
  'the Luminous',
  'the Cautious',
  'the Irreproducible',
  'the Half-Asleep',
  'the Victorious',
]

export function epithetOf(seed: string): string {
  return EPITHETS[hashOf(`epithet:${seed}`) % EPITHETS.length] ?? 'the Curious'
}

/** The full title a familiar answers to, such as "Nib the Patient". */
export function titledName(name: string, seed: string): string {
  return `${name} ${epithetOf(seed)}`
}
