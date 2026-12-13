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
    grownFlavor: 'It has learned the shape of your codebase and stopped guessing.',
    radiantFlavor: 'It hums with every clean build you have ever shipped.',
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
    grownFlavor: 'Its roots have found the quiet parts of the repository.',
    radiantFlavor: 'It flowers whenever the tests pass twice in a row.',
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
    grownFlavor: 'It has learned which errors are worth reflecting.',
    radiantFlavor: 'It scatters a small rainbow over every merge.',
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
    grownFlavor: 'It no longer naps on flaky tests. It waits them out.',
    radiantFlavor: 'Its wings spell out a green check.',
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
    grownFlavor: 'It has stopped clucking at every warning.',
    radiantFlavor: 'It sings the linter to sleep.',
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
    grownFlavor: 'It knows the shortest path from diff to done.',
    radiantFlavor: 'It leaves a trail of tiny green checks.',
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
    grownFlavor: 'It has sorted its hoard by how often you use it.',
    radiantFlavor: 'It remembers every branch you have ever rescued.',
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
    grownFlavor: 'It has made a home in the quiet parts of the merge.',
    radiantFlavor: 'It leaves the conflict markers calm and glowing.',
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
    grownFlavor: 'It has stopped eating null pointers for sport.',
    radiantFlavor: 'It turns nulls into small, harmless sparks.',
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
    grownFlavor: 'It has learned to hold the stack without dropping it.',
    radiantFlavor: 'It carries the whole build in its cheeks.',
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
    grownFlavor: 'It has found a steadier orbit around the scheduler.',
    radiantFlavor: 'It leaves a bright line across every release.',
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
    grownFlavor: 'It has learned to hum without waking the build.',
    radiantFlavor: 'It glows like a release that landed on the first try.',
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
