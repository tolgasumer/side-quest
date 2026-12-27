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
/** A low first bar gets new pets to their first levels and Evolve sooner. */
export const START_THRESHOLD = 4
export const START_POWER = 4
export const LEVEL_POWER = 2
export const THRESHOLD_STEP = 1
export const MAX_TURN_XP = 6
export const EVOLVE_LEVEL = 15
export const EVOLVE_DAMAGE_BONUS = 0.1
export const OFFLINE_MS_PER_XP = 60 * 60 * 1000
export const OFFLINE_XP_CAP = 8

/** A nap pays 1 XP per full hour away, capped at 8 XP. */
export function offlineXpOf(elapsedMs: number): number {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0

  return Math.min(OFFLINE_XP_CAP, Math.floor(elapsedMs / OFFLINE_MS_PER_XP))
}

/** The pet's own power: this level track, banked Evolve power and fused keepsakes. */
export function petPowerOf(pet: Pet): number {
  return pet.power + pet.evolvedPower + pet.keepsakes
}

/** Each Evolve star adds +10% to all power, forever. */
export function evolveMultiplierOf(pet: Pick<Pet, 'evolutions'>): number {
  return 1 + Math.max(0, pet.evolutions) * EVOLVE_DAMAGE_BONUS
}

/** One normal hit from the pet and its charm, after Evolve stars. */
export function attackPowerOf(pet: Pet, charmPower = 0): number {
  return Math.round((petPowerOf(pet) + charmPower) * evolveMultiplierOf(pet))
}

export function evolveBonusPercentOf(evolutions: number): number {
  return Math.round(Math.max(0, evolutions) * EVOLVE_DAMAGE_BONUS * 100)
}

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

const QUEUED_ACTION_LIMIT = 32

/**
 * Keep a queued turn's earning actions. Bash-only actions are worth no XP, so
 * they must never push an earlier real action out of the stored slice. Every
 * distinct earning kind survives the cap.
 */
export function trimQueuedActions(actions: readonly Action[], limit = QUEUED_ACTION_LIMIT): Action[] {
  const earning = actions.filter(action => WORK_XP[action.kind] > 0)

  if (earning.length <= limit) return earning.map(action => ({ ...action }))

  const picked = new Set<number>()
  const lastIndexByKind = new Map<ActionKind, number>()

  earning.forEach((action, index) => {
    lastIndexByKind.set(action.kind, index)
  })

  for (const index of lastIndexByKind.values()) picked.add(index)

  for (let index = earning.length - 1; index >= 0 && picked.size < limit; index -= 1) {
    picked.add(index)
  }

  return [...picked].sort((left, right) => left - right).map(index => ({ ...earning[index]! }))
}

export type PetStage = 'baby' | 'young' | 'adult' | 'elder'

export function stageOf(level: number): PetStage {
  if (level >= 15) return 'elder'
  if (level >= 10) return 'adult'
  if (level >= 5) return 'young'

  return 'baby'
}

/** The visible stage language: auras, badges and the next threshold. */
export const PET_STAGE: Record<PetStage, { label: string; aura: string; next: number | null }> = {
  baby: { label: 'baby', aura: '', next: 5 },
  young: { label: 'young', aura: '✦', next: 10 },
  adult: { label: 'adult', aura: '✦✦', next: 15 },
  elder: { label: 'elder', aura: '✧', next: null },
}

/** The same stage aura in plain ASCII for glyph-limited terminals. */
export const PET_STAGE_ASCII: Record<PetStage, string> = {
  baby: '',
  young: '+',
  adult: '++',
  elder: '#',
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

/** The owner's name, or the species label when the pet is still unnamed. */
export function petNameOf(pet: Pet): string {
  return pet.name === '' ? PET_LOOK[pet.species].label : pet.name
}

/** A named pet reads as "Mochi the Fox · young"; an unnamed one as "Fox · young". */
export function petTitleOf(pet: Pet): string {
  const look = PET_LOOK[pet.species].label
  const stage = stageOf(pet.level)

  return pet.name === '' ? `${look} · ${stage}` : `${pet.name} the ${look} · ${stage}`
}

/** True until the first work turn has played: the pet is new and can still pick a look. */
export function isStarterSave(save: PetSave): boolean {
  return save.pet.evolutions === 0
    && save.pet.level === START_LEVEL
    && save.pet.xp === START_XP
    && save.boss.depth === 1
    && save.boss.hits === 0
    && save.boss.hp === save.boss.maxHp
}

/** The look is chosen before the first work turn, then it is the pet's identity. */
export function canChangeSpecies(save: PetSave): boolean {
  return isStarterSave(save)
}

/** A permanent Evolve star. More than one shows the rank as a number. */
export function evolutionMarkOf(evolutions: number, ascii = false): string {
  if (evolutions <= 0) return ''

  const mark = ascii ? '*' : '★'

  return evolutions === 1 ? mark : `${mark}${evolutions}`
}

/** The species glyph with a distinct aura at every form and a star per Evolve. */
export function petGlyph(species: PetSpecies, level: number, evolutions = 0): string {
  const glyph = PET_LOOK[species].glyph
  const stage = stageOf(level)
  const base = stage === 'elder' ? `✧${glyph}✧` : `${glyph}${PET_STAGE[stage].aura}`

  return `${base}${evolutionMarkOf(evolutions)}`
}
