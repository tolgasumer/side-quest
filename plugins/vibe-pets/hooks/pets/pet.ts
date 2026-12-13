import type { Action, ActionKind, PetSave, PetSpecies } from './types'

export const PET_SPECIES: readonly PetSpecies[] = ['cat', 'fox', 'owl']

export const PET_LOOK: Record<PetSpecies, { label: string; glyph: string }> = {
  cat: { label: 'Cat', glyph: '🐈' },
  fox: { label: 'Fox', glyph: '🦊' },
  owl: { label: 'Owl', glyph: '🦉' },
}

export const START_LEVEL = 1
export const START_XP = 0
export const START_THRESHOLD = 10
export const START_POWER = 4
export const LEVEL_POWER = 2
export const THRESHOLD_STEP = 5
export const MAX_TURN_XP = 6

/** Distinct work kinds earn XP; repeated edits in one turn still count once. */
export const WORK_XP: Record<ActionKind, number> = {
  edit: 1,
  'test-red': 1,
  'test-green': 2,
  commit: 3,
  delete: 3,
  bash: 0,
}

export function workXpOf(actions: readonly Action[]): number {
  let total = 0

  for (const kind of new Set(actions.map(action => action.kind))) {
    total += WORK_XP[kind]
  }

  return Math.min(MAX_TURN_XP, total)
}

export type PetStage = 'kit' | 'grown' | 'radiant' | 'mythic'

export function stageOf(level: number): PetStage {
  if (level >= 15) return 'mythic'
  if (level >= 10) return 'radiant'
  if (level >= 5) return 'grown'

  return 'kit'
}

export function speciesOf(value: unknown): PetSpecies | null {
  return typeof value === 'string' && (PET_SPECIES as readonly string[]).includes(value) ? (value as PetSpecies) : null
}

export function petTitle(species: PetSpecies, level: number): string {
  return `${PET_LOOK[species].label} · ${stageOf(level)}`
}

/** The look is chosen before the first work turn, then it is the pet's identity. */
export function canChangeSpecies(save: PetSave): boolean {
  return save.pet.level === 1
    && save.pet.xp === 0
    && save.boss.depth === 1
    && save.boss.hits === 0
    && save.boss.hp === save.boss.maxHp
}

/** The species glyph with a small aura at the later evolutions. */
export function petGlyph(species: PetSpecies, level: number): string {
  const glyph = PET_LOOK[species].glyph
  const stage = stageOf(level)

  if (stage === 'radiant') return `${glyph}✦`
  if (stage === 'mythic') return `${glyph}✧`

  return glyph
}
