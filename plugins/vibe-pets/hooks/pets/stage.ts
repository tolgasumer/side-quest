import type { Affinity, Species, Stage } from './types'

/** Two stars is grown, three is radiant. One star is the pet as you met it. */
export const stageOf = (stars: number): Stage => (stars >= 3 ? 3 : stars === 2 ? 2 : 1)

export const STAGE_LABELS: Record<Stage, string> = {
  1: '',
  2: 'grown',
  3: 'radiant',
}

/**
 * The word a pet earns from its element as it grows. Base pets go by name
 * alone; grown and radiant pets add the next word in the chain. The stage
 * pill still says grown or radiant, so a title never repeats the stage.
 */
export const ELEMENT_TITLES: Record<Affinity, Record<2 | 3, string>> = {
  fire: { 2: 'Kindled', 3: 'Beacon' },
  water: { 2: 'Tidal', 3: 'Deep' },
  earth: { 2: 'Rooted', 3: 'Bloom' },
  air: { 2: 'Drifting', 3: 'Gale' },
}

/**
 * Each element grows into its own ramp instead of a single hue rotation. The
 * darkest color becomes the outline, the brightest becomes the accent. Keeping
 * the ramp short makes the sprite read as a deliberate variant.
 */
export const STAGE_PALETTES: Record<Affinity, Record<2 | 3, readonly string[]>> = {
  fire: {
    2: ['#2b1620', '#5c2626', '#9e3b2e', '#d96a3a', '#f3a45e', '#ffe2a8'],
    3: ['#1f1018', '#4a1626', '#8c2338', '#d63a3a', '#ff9f1c', '#fff4c2'],
  },
  water: {
    2: ['#1b2433', '#2c3e5c', '#3f6f86', '#3fa9a0', '#75e3ff', '#d9fbff'],
    3: ['#131a2a', '#243659', '#3f6fa8', '#59b8ff', '#bff4ff', '#ffffff'],
  },
  earth: {
    2: ['#2a1f1a', '#5c3b2e', '#8c5a3c', '#b57a4a', '#d9a86b', '#f2dfb0'],
    3: ['#1f2a1c', '#3f5a2e', '#6f8a3c', '#a8c44a', '#e8e18a', '#fffbd4'],
  },
  air: {
    2: ['#262438', '#3f3a5c', '#6b6290', '#9a8fc0', '#c7b8e8', '#f0ecff'],
    3: ['#1f2130', '#3a3f58', '#6f7aa8', '#a9b8ff', '#d9e4ff', '#ffffff'],
  },
}

export function stageLabelOf(stars: number): string {
  return STAGE_LABELS[stageOf(stars)]
}

export function elementTitleOf(affinity: Affinity, stars: number): string {
  const stage = stageOf(stars)

  if (stage === 1) return ''

  return `the ${ELEMENT_TITLES[affinity][stage]}`
}

/** The line a pet shows at its current stage, falling back to the base flavor. */
export function stageFlavorOf(species: Species, stage: Stage): string {
  if (stage === 3) return species.radiantFlavor ?? species.flavor
  if (stage === 2) return species.grownFlavor ?? species.flavor

  return species.flavor
}

/** A small stage mark for the guide, card and panel. Empty at stage one. */
export function stageMarkOf(stars: number, ascii = false): string {
  const stage = stageOf(stars)

  if (stage === 3) return ascii ? '*' : '✦'
  if (stage === 2) return ascii ? '^' : '✧'

  return ''
}
