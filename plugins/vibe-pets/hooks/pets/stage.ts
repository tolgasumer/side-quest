import type { Species, Stage } from './types'

/** Two stars is grown, three is radiant. One star is the pet as you met it. */
export const stageOf = (stars: number): Stage => (stars >= 3 ? 3 : stars === 2 ? 2 : 1)

export const STAGE_LABELS: Record<Stage, string> = {
  1: '',
  2: 'grown',
  3: 'radiant',
}

export const STAGE_TITLES: Record<Stage, string> = {
  1: '',
  2: 'Grown',
  3: 'Radiant',
}

export function stageLabelOf(stars: number): string {
  return STAGE_LABELS[stageOf(stars)]
}

export function stageTitleOf(stars: number): string {
  return STAGE_TITLES[stageOf(stars)]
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
