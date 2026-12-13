import { strikeOf } from './battle'
import { bossOf } from './boss'
import { activeLuck, activePower, activeXp, charmOf } from './loot'
import { LEVEL_POWER, THRESHOLD_STEP, workXpOf } from './pet'
import { cloneSave } from './save'
import type { Action, Charm, GuildSave, PetSpecies, TurnResult } from './types'

/** One meaningful turn: work XP, one boss attack, one possible charm drop. */
export function applyTurn(save: GuildSave, actions: readonly Action[], seed: string, now: number): TurnResult | null {
  if (save.pendingCharm !== null) return null

  const xp = workXpOf(actions)

  if (xp === 0) return null

  const next = cloneSave(save)
  next.pet.xp += xp + activeXp(next.charm)

  let leveled = false

  while (next.pet.xp >= next.pet.threshold) {
    next.pet.level += 1
    next.pet.power += LEVEL_POWER
    next.pet.xp -= next.pet.threshold
    next.pet.threshold += THRESHOLD_STEP
    leveled = true
  }

  const attack = strikeOf(next.pet, next.charm, seed)
  const boss = next.boss
  const hp = Math.max(0, boss.hp - attack.damage)
  const killed = hp === 0
  let drop: Charm | null = null

  next.boss = killed ? bossOf(boss.depth + 1) : { ...boss, hp }

  if (killed) {
    drop = charmOf(`${seed}:charm`, boss.elite, activeLuck(next.charm))
    next.pendingCharm = drop
  }

  next.updatedAt = now

  return {
    save: next,
    strike: {
      ...attack,
      xp,
      leveled,
      killed,
      drop,
      bossName: boss.name,
    },
    drop,
  }
}

/** Equip one charm. The old charm is replaced; there is no inventory. */
export function equipCharm(save: GuildSave, charm: Charm, now: number): GuildSave {
  const next = cloneSave(save)
  next.charm = { ...charm }
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/** Dismiss a drop without equipping it. */
export function discardCharm(save: GuildSave, now: number): GuildSave {
  const next = cloneSave(save)
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/** Change only the pet's look. Species has no mechanical effect. */
export function changeSpecies(save: GuildSave, species: PetSpecies, now: number): GuildSave {
  const next = cloneSave(save)
  next.pet.species = species
  next.updatedAt = now

  return next
}

export function powerOf(save: GuildSave): number {
  return save.pet.power + activePower(save.charm)
}
