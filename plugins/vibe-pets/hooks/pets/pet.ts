import type { Action, ActionKind, Pet, PetSave, PetSpecies } from './types'

export const PET_SPECIES: readonly PetSpecies[] = ['cat', 'fox', 'owl']

export const PET_LOOK: Record<PetSpecies, { label: string; glyph: string }> = {
  cat: { label: 'Cat', glyph: '🐈' },
  fox: { label: 'Fox', glyph: '🦊' },
  owl: { label: 'Owl', glyph: '🦉' },
}

export const MAX_PET_NAME = 20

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

/** The visible stage language: auras, badges and the next threshold. */
export const PET_STAGE: Record<PetStage, { label: string; aura: string; next: number | null }> = {
  kit: { label: 'kit', aura: '', next: 5 },
  grown: { label: 'grown', aura: '✦', next: 10 },
  radiant: { label: 'radiant', aura: '✦✦', next: 15 },
  mythic: { label: 'mythic', aura: '✧', next: null },
}

/** The same stage aura in plain ASCII for glyph-limited terminals. */
export const PET_STAGE_ASCII: Record<PetStage, string> = {
  kit: '',
  grown: '+',
  radiant: '++',
  mythic: '#',
}

export function nextStageAt(level: number): number | null {
  return PET_STAGE[stageOf(level)].next
}

export function speciesOf(value: unknown): PetSpecies | null {
  return typeof value === 'string' && (PET_SPECIES as readonly string[]).includes(value) ? (value as PetSpecies) : null
}

export function petTitle(species: PetSpecies, level: number): string {
  return `${PET_LOOK[species].label} · ${stageOf(level)}`
}

/** A pet name is a short label, not a place to smuggle control codes into a card. */
export function cleanPetName(value: unknown): string {
  if (typeof value !== 'string') return ''

  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[^\p{L}\p{N} '\-]/gu, '')
    .trim()
    .slice(0, MAX_PET_NAME)
    .trim()
}

/** The keeper's name, or the species label when the pet is still unnamed. */
export function petNameOf(pet: Pet): string {
  return pet.name === '' ? PET_LOOK[pet.species].label : pet.name
}

/** A named pet reads as "Mochi the Fox · grown"; an unnamed one as "Fox · grown". */
export function petTitleOf(pet: Pet): string {
  const look = PET_LOOK[pet.species].label
  const stage = stageOf(pet.level)

  return pet.name === '' ? `${look} · ${stage}` : `${pet.name} the ${look} · ${stage}`
}

/** The look is chosen before the first work turn, then it is the pet's identity. */
export function canChangeSpecies(save: PetSave): boolean {
  return save.pet.level === 1
    && save.pet.xp === 0
    && save.boss.depth === 1
    && save.boss.hits === 0
    && save.boss.hp === save.boss.maxHp
}

/** The species glyph with a distinct aura at every evolution. */
export function petGlyph(species: PetSpecies, level: number): string {
  const glyph = PET_LOOK[species].glyph
  const stage = stageOf(level)

  if (stage === 'mythic') return `✧${glyph}✧`

  return `${glyph}${PET_STAGE[stage].aura}`
}
