import { charmAbilitiesOf } from './abilities'
import { appendNote, strikeOf } from './battle'
import { BOSS_LIMIT, bossOf, cycleOf } from './boss'
import { activeLuck, activePower, activeXp, charmOf, fuseValueOf } from './loot'
import {
  EVOLVE_LEVEL,
  LEVEL_POWER,
  MAX_TURN_XP,
  OFFLINE_MS_PER_XP,
  START_LEVEL,
  START_POWER,
  START_THRESHOLD,
  START_XP,
  THRESHOLD_STEP,
  attackPowerOf,
  canChangeSpecies,
  cleanPetName,
  offlineXpOf,
  stageOf,
  workXpOf,
  type PetStage,
} from './pet'
import { isTriple } from './reels'
import { cloneSave } from './save'
import type { Action, Charm, Moment, Pet, PetSave, PetSpecies, TurnResult } from './types'

type XpGain = { leveled: boolean; formed: boolean; levels: number }

/** Add XP and level until the bar is clear; crossing 5, 10 or 15 unlocks a new form. */
function gainXp(pet: Pet, amount: number): XpGain {
  pet.xp += amount

  let leveled = false
  let formed = false
  let levels = 0

  while (pet.xp >= pet.threshold) {
    const previousStage = stageOf(pet.level)
    pet.level += 1
    pet.power += LEVEL_POWER
    pet.xp -= pet.threshold
    pet.threshold += THRESHOLD_STEP
    leveled = true
    levels += 1

    if (stageOf(pet.level) !== previousStage) {
      pet.power += 1
      formed = true
    }
  }

  return { leveled, formed, levels }
}

/** One meaningful turn: work XP, one boss attack, one possible charm drop. */
export function applyTurn(save: PetSave, actions: readonly Action[], seed: string, now: number): TurnResult | null {
  if (save.pendingCharm !== null) return null

  const workXp = workXpOf(actions)

  if (workXp === 0) return null

  const next = cloneSave(save)
  const abilities = new Set(next.charm === null ? [] : charmAbilitiesOf(next.charm))
  const preview = strikeOf(next.pet, next.charm, seed)
  const previewMiss = preview.reels.every(hit => !hit)
  const snackXp = abilities.has('snack') && previewMiss ? 2 : 0
  const xp = workXp + snackXp

  const gained = gainXp(next.pet, xp + activeXp(next.charm))
  const leveled = gained.leveled
  const evolved = gained.formed

  const attack = strikeOf(next.pet, next.charm, seed)
  const miss = attack.reels.every(hit => !hit)
  const boss = next.boss
  const retry = boss.retry
  const hp = Math.max(0, boss.hp - attack.damage)
  const killed = hp === 0
  let hits = boss.hits + 1
  let note = attack.note

  if (abilities.has('guard') && miss) {
    hits = boss.hits
    note = appendNote(note, "CHARM: miss didn't count")
  }

  if (abilities.has('lucky') && isTriple(attack.reels)) {
    hits = Math.max(0, hits - 1)
    note = appendNote(note, 'CHARM: +1 roll')
  }

  if (abilities.has('snack') && miss) note = appendNote(note, 'CHARM: +2 XP')

  const escaped = !killed && hits >= BOSS_LIMIT
  const finish = !killed && !escaped && hp <= powerOf(next)
  let drop: Charm | null = null

  if (killed) {
    next.boss = bossOf(boss.depth + 1)
    drop = charmOf(
      `${seed}:charm`,
      boss.elite,
      activeLuck(next.charm),
      cycleOf(boss.depth),
      boss.champion,
      boss.depth === 1,
    )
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
      champion: boss.champion,
      cycle: cycleOf(boss.depth),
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

/** Dismiss a drop without equipping or fusing it. */
export function discardCharm(save: PetSave, now: number): PetSave {
  const next = cloneSave(save)
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/** Bank a work turn while a charm waits for equip, fuse or discard. */
export function queueWorkTurn(save: PetSave, actions: readonly Action[], seed: string, now: number): PetSave {
  if (save.pendingCharm === null || workXpOf(actions) === 0) return save

  const next = cloneSave(save)
  const existing = next.queuedTurn === null ? [] : next.queuedTurn.actions
  const merged = [...existing, ...actions.map(action => ({ ...action }))].slice(-32)

  next.queuedTurn = {
    actions: merged,
    seed: seed.trim() === '' ? `queued:${now}` : seed.slice(0, 120),
    at: now,
  }
  next.updatedAt = now

  return next
}

export type QueuedResolution = {
  save: PetSave
  outcome: TurnResult | null
}

/** Play a banked work turn once the waiting charm has been resolved. */
export function resolveQueuedTurn(save: PetSave, now: number): QueuedResolution {
  const queued = save.queuedTurn

  if (queued === null || save.pendingCharm !== null) return { save, outcome: null }

  const cleared = cloneSave(save)
  cleared.queuedTurn = null

  const outcome = applyTurn(cleared, queued.actions, queued.seed, now)

  return { save: outcome === null ? cleared : outcome.save, outcome }
}

/** Fuse a waiting charm into permanent pet power and clear the drop. */
export function fuseCharm(save: PetSave, now: number): PetSave {
  const drop = save.pendingCharm

  if (drop === null) return save

  const next = cloneSave(save)
  next.pet.keepsakes += fuseValueOf(drop)
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/** Evolve unlocks at Elder Lv.15, once no drop is waiting. */
export function canEvolve(save: PetSave): boolean {
  return save.pet.level >= EVOLVE_LEVEL && save.pendingCharm === null
}

/**
 * Evolve resets the level track, not the boss ladder. This level's power is
 * banked, the pet starts again at Lv.1 as a Baby, and the boss depth, keepsakes,
 * charm, name and species all persist.
 */
export function evolvePet(save: PetSave, now: number): PetSave {
  if (!canEvolve(save)) return save

  const next = cloneSave(save)
  next.pet.evolvedPower += next.pet.power
  next.pet.power = START_POWER
  next.pet.level = START_LEVEL
  next.pet.xp = START_XP
  next.pet.threshold = START_THRESHOLD
  next.pet.evolutions += 1
  next.updatedAt = now

  return next
}

export type OfflineGain = {
  save: PetSave
  xp: number
  hours: number
  leveled: boolean
  formed: boolean
  stage: PetStage | null
}

/** A nap pays a little capped XP for time away; it never moves the boss. */
export function trainOffline(save: PetSave, now: number): OfflineGain {
  const elapsed = Math.max(0, now - save.updatedAt)
  const xp = offlineXpOf(elapsed)

  if (xp === 0) {
    return { save, xp: 0, hours: 0, leveled: false, formed: false, stage: null }
  }

  const next = cloneSave(save)
  const gain = gainXp(next.pet, xp)
  next.updatedAt = now

  return {
    save: next,
    xp,
    hours: Math.floor(elapsed / OFFLINE_MS_PER_XP),
    leveled: gain.leveled,
    formed: gain.formed,
    stage: gain.formed ? stageOf(next.pet.level) : null,
  }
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
  return attackPowerOf(save.pet, activePower(save.charm))
}
