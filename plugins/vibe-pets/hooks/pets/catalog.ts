import type { Affinity, Rarity, Species } from './types'

/**
 * Every pet is original. The names are soft and sayable so anyone can
 * repeat them; the coding flavor lives in the flavor text, where a developer
 * finds the wink. The tiles are CC0 art, recolored only through their palette.
 */
export const SPECIES: readonly Species[] = [
  {
    id: 'nib',
    name: 'Bloop',
    rarity: 'common',
    affinity: 'pulse',
    body: 'blob',
    glyph: '🫧',
    ascii: 'b',
    flavor: 'It finishes your sentences and eats stray semicolons.',
  },
  {
    id: 'mossbit',
    name: 'Fern',
    rarity: 'common',
    affinity: 'moss',
    body: 'blob',
    glyph: '🐸',
    ascii: 'f',
    flavor: 'It grows in the quiet gaps between commits.',
  },
  {
    id: 'prismite',
    name: 'Prism',
    rarity: 'common',
    affinity: 'prism',
    body: 'serpent',
    glyph: '💠',
    ascii: 'p',
    flavor: 'It turns type errors into harmless little rainbows.',
  },
  {
    id: 'static',
    name: 'Buzz',
    rarity: 'common',
    affinity: 'static',
    body: 'moth',
    glyph: '🐝',
    ascii: 'z',
    flavor: 'A fuzzy glitch that naps on flaky tests.',
  },
  {
    id: 'lint-lark',
    name: 'Clover',
    rarity: 'common',
    affinity: 'prism',
    body: 'bird',
    glyph: '🐔',
    ascii: 'c',
    flavor: 'It clucks only when the linter is quiet.',
  },
  {
    id: 'patch-pup',
    name: 'Patch',
    rarity: 'common',
    affinity: 'moss',
    body: 'quad',
    glyph: '🐶',
    ascii: 'a',
    flavor: 'It sleeps on clean diffs and wakes for walks.',
  },
  {
    id: 'cache-crow',
    name: 'Sage',
    rarity: 'uncommon',
    affinity: 'static',
    body: 'bird',
    glyph: '🦉',
    ascii: 's',
    flavor: 'It hoards stale data in a nest of old branches.',
  },
  {
    id: 'merge-moth',
    name: 'Luna',
    rarity: 'uncommon',
    affinity: 'moss',
    body: 'moth',
    glyph: '🦋',
    ascii: 'l',
    flavor: 'It is drawn to conflict markers and leaves them calm.',
  },
  {
    id: 'null-newt',
    name: 'Ziggy',
    rarity: 'uncommon',
    affinity: 'prism',
    body: 'serpent',
    glyph: '🦎',
    ascii: 'g',
    flavor: 'It eats null pointers for breakfast.',
  },
  {
    id: 'stackling',
    name: 'Cheeks',
    rarity: 'rare',
    affinity: 'pulse',
    body: 'quad',
    glyph: '🐹',
    ascii: 'k',
    flavor: 'It stuffs the whole stack into its cheeks.',
  },
  {
    id: 'kernel-kite',
    name: 'Comet',
    rarity: 'rare',
    affinity: 'pulse',
    body: 'quad',
    glyph: '🦄',
    ascii: 'o',
    flavor: 'It rides the scheduler across the sky.',
  },
  {
    id: 'gilded-wisp',
    name: 'Halo',
    rarity: 'anomaly',
    affinity: 'pulse',
    body: 'shard',
    glyph: '👼',
    ascii: 'h',
    flavor: 'A passing build touched it. It hums in gold.',
  },
]

export const RARITY_WEIGHTS: Record<Rarity, number> = {
  common: 70,
  uncommon: 22,
  rare: 7,
  anomaly: 1,
}

export const RARITY_LABELS: Record<Rarity, string> = {
  common: 'common',
  uncommon: 'uncommon',
  rare: 'rare',
  anomaly: 'mythic',
}

export const RARITY_COLORS: Record<Rarity, string> = {
  common: 'inactive',
  uncommon: 'success',
  rare: 'suggestion',
  anomaly: 'warning',
}

export const RARITY_RANK: Record<Rarity, number> = {
  anomaly: 3,
  rare: 2,
  uncommon: 1,
  common: 0,
}

export const AFFINITY_LABELS: Record<Affinity, string> = {
  pulse: 'Pulse',
  moss: 'Moss',
  prism: 'Prism',
  static: 'Static',
}

/** The four types in the order the guide and the Next line use. */
export const AFFINITIES: readonly Affinity[] = ['pulse', 'moss', 'prism', 'static']

export const AFFINITY_COLORS: Record<Affinity, string> = {
  pulse: 'claude',
  moss: 'success',
  prism: 'suggestion',
  static: 'warning',
}

export function speciesOf(id: string | null | undefined): Species | null {
  if (!id) return null

  return SPECIES.find(candidate => candidate.id === id) ?? null
}

export function speciesByRarity(rarity: Rarity): readonly Species[] {
  return SPECIES.filter(species => species.rarity === rarity)
}
