import { battleOf } from './battle'
import { leanOf } from './classes'
import { activeLuck, charmOf } from './loot'
import { rollOf } from './rng'
import { cloneSave, isLevelReady } from './save'
import type { Action, Charm, ClassName, GuildSave, TurnResult } from './types'

export const DROP_WIN = 0.2
export const DROP_LOSS = 0.05
export const PITY = 8
export const LEVEL_POWER = 2
export const LEAN_POWER = 1

/**
 * One meaningful turn. The caller passes the earning actions seen during the
 * turn; an empty or non-earning list means the guild rests and nothing happens.
 */
export function applyTurn(save: GuildSave, actions: readonly Action[], seed: string, now: number): TurnResult | null {
  if (isLevelReady(save) || save.pendingCharm !== null) return null

  const lean = leanOf(actions)

  if (lean === null) return null

  const battle = battleOf(save.hero, lean, seed)
  const next = cloneSave(save)
  next.hero.xp += battle.xp
  next.hero.wins += battle.won ? 1 : 0
  next.hero.losses += battle.won ? 0 : 1
  next.pendingLean = lean
  next.updatedAt = now

  const pity = battle.won ? save.pity + 1 : save.pity
  const roll = rollOf(`${seed}:drop`)
  const dropped = battle.rival.elite || (battle.won ? roll < DROP_WIN || pity >= PITY : roll < DROP_LOSS)
  let drop: Charm | null = null

  if (dropped) {
    drop = charmOf(`${seed}:charm`, battle.rival.elite, activeLuck(save.hero.charm, save.hero.className))
    next.pity = 0
  } else {
    next.pity = pity
  }

  next.pendingCharm = drop

  return { save: next, battle, drop }
}

/** Spend a full XP bar on a class. The chosen class carries the power forward. */
export function chooseClass(save: GuildSave, className: ClassName, lean: ClassName | null, now: number): GuildSave {
  if (!isLevelReady(save)) return save

  const next = cloneSave(save)
  next.hero.power += LEVEL_POWER + (lean === className ? LEAN_POWER : 0)
  next.hero.className = className
  next.hero.level += 1
  next.hero.xp -= next.hero.threshold
  next.hero.threshold += 2
  next.pendingLean = null
  next.updatedAt = now

  return next
}

/** Equip one charm. The old charm is replaced; there is no inventory. */
export function equipCharm(save: GuildSave, charm: Charm, now: number): GuildSave {
  const next = cloneSave(save)
  next.hero.charm = { ...charm }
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

export function heroPowerOf(save: GuildSave): number {
  const charmPower = save.hero.charm !== null && save.hero.charm.className === save.hero.className
    ? save.hero.charm.power
    : 0

  return save.hero.power + charmPower
}
