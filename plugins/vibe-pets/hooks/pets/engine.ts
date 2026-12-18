import { strikeOf } from './battle'
import { BOSS_LIMIT, bossOf } from './boss'
import { activeLuck, activePower, activeXp, charmOf } from './loot'
import {
  LEVEL_POWER,
  MAX_TURN_XP,
  THRESHOLD_STEP,
  canChangeSpecies,
  cleanPetName,
  stageOf,
  workXpOf,
} from './pet'
import { isTriple } from './reels'
import { cloneSave } from './save'
import type { Action, Charm, Moment, PetSave, PetSpecies, TurnResult } from './types'

/** One meaningful turn: work XP, one boss attack, one possible charm drop. */
export function applyTurn(save: PetSave, actions: readonly Action[], seed: string, now: number): TurnResult | null {
  if (save.pendingCharm !== null) return null

  const workXp = workXpOf(actions)

  if (workXp === 0) return null

  const next = cloneSave(save)
  const ability = next.charm?.ability ?? null
  const preview = strikeOf(next.pet, next.charm, seed)
  const previewMiss = preview.reels.every(hit => !hit)
  const snackXp = ability === 'snack' && previewMiss ? 2 : 0
  const xp = workXp + snackXp

  next.pet.xp += xp + activeXp(next.charm)

  let leveled = false
  let evolved = false

  while (next.pet.xp >= next.pet.threshold) {
    const previousStage = stageOf(next.pet.level)
    next.pet.level += 1
    next.pet.power += LEVEL_POWER
    next.pet.xp -= next.pet.threshold
    next.pet.threshold += THRESHOLD_STEP
    leveled = true

    if (stageOf(next.pet.level) !== previousStage) {
      next.pet.power += 1
      evolved = true
    }
  }

  const attack = strikeOf(next.pet, next.charm, seed)
  const miss = attack.reels.every(hit => !hit)
  const boss = next.boss
  const retry = boss.retry
  const hp = Math.max(0, boss.hp - attack.damage)
  const killed = hp === 0
  let hits = boss.hits + 1
  let note = attack.note

  if (ability === 'guard' && miss) {
    hits = boss.hits
    note = 'CHARM: escape held'
  }

  if (ability === 'lucky' && isTriple(attack.reels)) {
    hits = Math.max(0, hits - 1)
    note = 'CHARM: +1 roll'
  }

  if (ability === 'snack' && miss) note = 'CHARM: +2 XP'

  const escaped = !killed && hits >= BOSS_LIMIT
  const finish = !killed && !escaped && hp <= next.pet.power + activePower(next.charm)
  let drop: Charm | null = null

  if (killed) {
    next.boss = bossOf(boss.depth + 1)
    drop = charmOf(`${seed}:charm`, boss.elite, activeLuck(next.charm))
    next.pendingCharm = drop
  } else if (escaped) {
    next.boss = { ...bossOf(boss.depth), retry: true }
  } else {
    next.boss = { ...boss, hp, hits, retry: false }
  }

  let moment: Moment | null = null

  if (killed) {
    moment = {
      kind: 'boss-down',
      boss: boss.name,
      nextBoss: next.boss.name,
      elite: boss.elite,
      depth: next.boss.depth,
      mythic: drop?.rarity === 'mythic' ? drop.name : null,
    }
  } else if (escaped) {
    moment = { kind: 'escape', boss: boss.name }
  } else if (evolved) {
    moment = { kind: 'evolve', stage: stageOf(next.pet.level) }
  } else if (isTriple(attack.reels)) {
    moment = { kind: 'triple' }
  } else if (finish) {
    moment = { kind: 'finish', hp }
  } else if (retry) {
    moment = { kind: 'rematch', boss: boss.name }
  } else if (workXp === MAX_TURN_XP) {
    moment = { kind: 'full-turn', xp: workXp }
  }

  next.updatedAt = now

  return {
    save: next,
    strike: {
      ...attack,
      note,
      xp,
      leveled,
      evolved,
      killed,
      escaped,
      drop,
      bossName: boss.name,
      moment,
    },
    drop,
  }
}

/** Equip one charm. The old charm is replaced; there is no inventory. */
export function equipCharm(save: PetSave, charm: Charm, now: number): PetSave {
  const next = cloneSave(save)
  next.charm = { ...charm }
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/** Dismiss a drop without equipping it. */
export function discardCharm(save: PetSave, now: number): PetSave {
  const next = cloneSave(save)
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/** Change the pet's look before the first work turn, then it is the pet's identity. */
export function changeSpecies(save: PetSave, species: PetSpecies, now: number): PetSave {
  if (!canChangeSpecies(save)) return save

  const next = cloneSave(save)
  next.pet.species = species
  next.updatedAt = now

  return next
}

/** Name the pet. A rename is always allowed; the species is the identity that locks. */
export function namePet(save: PetSave, name: string, now: number): PetSave {
  const clean = cleanPetName(name)

  if (clean === '' || clean === save.pet.name) return save

  const next = cloneSave(save)
  next.pet.name = clean
  next.updatedAt = now

  return next
}

export function powerOf(save: PetSave): number {
  return save.pet.power + activePower(save.charm)
}
