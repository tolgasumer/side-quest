import type { Affinity, Rarity, Species } from './types'

/**
 * Every patchling is original. The names are developer wordplay, the shapes are
 * abstract, and the sprites are generated from the shape and a seed.
 */
export const SPECIES: readonly Species[] = [
  {
    id: 'nib',
    name: 'Nib',
    rarity: 'common',
    affinity: 'pulse',
    body: 'blob',
    glyph: '✏️',
    ascii: 'n',
    flavor: 'It finishes your sentences and eats stray semicolons.',
  },
  {
    id: 'mossbit',
    name: 'Mossbit',
    rarity: 'common',
    affinity: 'moss',
    body: 'blob',
    glyph: '🌱',
    ascii: 'm',
    flavor: 'It grows in the quiet gaps between commits.',
  },
  {
    id: 'prismite',
    name: 'Prismite',
    rarity: 'common',
    affinity: 'prism',
    body: 'shard',
    glyph: '🔹',
    ascii: 'p',
    flavor: 'It turns type errors into harmless little rainbows.',
  },
  {
    id: 'static',
    name: 'Static',
    rarity: 'common',
    affinity: 'static',
    body: 'blob',
    glyph: '⚡',
    ascii: 's',
    flavor: 'A fuzzy glitch that naps on flaky tests.',
  },
  {
    id: 'lint-lark',
    name: 'Lint Lark',
    rarity: 'common',
    affinity: 'prism',
    body: 'bird',
    glyph: '🐦',
    ascii: 'l',
    flavor: 'It sings only when the linter is quiet.',
  },
  {
    id: 'patch-pup',
    name: 'Patch Pup',
    rarity: 'common',
    affinity: 'moss',
    body: 'quad',
    glyph: '🐕',
    ascii: 'd',
    flavor: 'It sleeps on clean diffs and wakes for walks.',
  },
  {
    id: 'cache-crow',
    name: 'Cache Crow',
    rarity: 'uncommon',
    affinity: 'static',
    body: 'bird',
    glyph: '🪶',
    ascii: 'c',
    flavor: 'It hoards stale data in a nest of old branches.',
  },
  {
    id: 'merge-moth',
    name: 'Merge Moth',
    rarity: 'uncommon',
    affinity: 'moss',
    body: 'moth',
    glyph: '🦋',
    ascii: 'M',
    flavor: 'It is drawn to conflict markers and leaves them calm.',
  },
  {
    id: 'null-newt',
    name: 'Null Newt',
    rarity: 'uncommon',
    affinity: 'prism',
    body: 'serpent',
    glyph: '🦎',
    ascii: 'N',
    flavor: 'It eats null pointers for breakfast.',
  },
  {
    id: 'stackling',
    name: 'Stackling',
    rarity: 'rare',
    affinity: 'pulse',
    body: 'quad',
    glyph: '📚',
    ascii: 'S',
    flavor: 'A stack of blocks with very big ambitions.',
  },
  {
    id: 'kernel-kite',
    name: 'Kernel Kite',
    rarity: 'rare',
    affinity: 'pulse',
    body: 'shard',
    glyph: '🪁',
    ascii: 'K',
    flavor: 'It rides the scheduler across the sky.',
  },
  {
    id: 'gilded-wisp',
    name: 'Gilded Wisp',
    rarity: 'anomaly',
    affinity: 'pulse',
    body: 'shard',
    glyph: '✨',
    ascii: 'G',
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
  anomaly: 'anomaly',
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
