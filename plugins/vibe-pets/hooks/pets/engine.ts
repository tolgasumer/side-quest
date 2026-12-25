import { charmAbilitiesOf } from './abilities'
import { appendNote, expectedSpinDamageOf, strikeOf } from './battle'
import { FIGHT_ROLL_CAP, MAX_QUEUED_TURNS, bossDisplayNameOf, bossOf, bossSpinLimitOf, cycleOf } from './boss'
import { winChanceOf } from './forecast'
import { roundNotesTextOf } from './fight'
import { activeLuck, activePower, activeXp, charmOf, fuseValueOf, redrawCharmOf } from './loot'
import {
  EVOLVE_LEVEL,
  LEVEL_POWER,
  OFFLINE_MS_PER_XP,
  START_LEVEL,
  START_POWER,
  START_THRESHOLD,
  START_XP,
  THRESHOLD_STEP,
  attackPowerOf,
  canChangeSpecies,
  cleanPetName,
  isStarterSave,
  offlineXpOf,
  stageOf,
  workXpOf,
  type PetStage,
} from './pet'
import { isTriple } from './reels'
import { cloneSave } from './save'
import type { Action, Boss, Charm, FightMedal, Moment, Pet, PetSave, PetSpecies, StrikeRound, TurnResult } from './types'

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

type FightResult = {
  rounds: StrikeRound[]
  damage: number
  killed: boolean
  escaped: boolean
  misses: number
  counted: number
  limit: number
}

/**
 * Auto-play one entire boss encounter. Spins use three reels each and keep
 * coming until the boss drops or its counted-spin limit is reached. Guard
 * misses and Lucky triples do not advance the counter, a rematch adds two
 * counted spins, and the hard cap keeps a fight finite. A brand-new pet's first
 * fight is a warm-up and cannot escape.
 */
function playFight(pet: Pet, charm: Charm | null, boss: Boss, seed: string, warmUp: boolean): FightResult {
  const abilities = new Set(charm === null ? [] : charmAbilitiesOf(charm))
  const rounds: StrikeRound[] = []
  const limit = bossSpinLimitOf(boss.depth, boss.retry)
  let hp = boss.hp
  let counted = Math.min(Math.max(0, boss.hits), Math.max(0, limit - 1))
  let damage = 0
  let misses = 0
  let killed = false
  let index = 0

  while (!killed && rounds.length < FIGHT_ROLL_CAP) {
    const rollSeed = index === 0 ? seed : `${seed}:round:${index}`
    const attack = strikeOf(pet, charm, rollSeed)
    const miss = attack.reels.every(hit => !hit)
    const triple = isTriple(attack.reels)
    let note = attack.note
    let nextCounted = counted + 1

    if (abilities.has('guard') && miss) {
      nextCounted = counted
      note = appendNote(note, "CHARM: miss didn't count")
    }

    if (abilities.has('lucky') && triple) {
      nextCounted = counted
      note = appendNote(note, 'CHARM: +1 spin')
    }

    if (abilities.has('snack') && miss) note = appendNote(note, 'CHARM: +2 XP')

    counted = nextCounted
    damage += attack.damage
    if (miss) misses += 1
    hp = Math.max(0, hp - attack.damage)

    rounds.push({
      damage: attack.damage,
      reels: attack.reels,
      note,
      hp,
    })

    if (hp === 0) {
      killed = true
      break
    }

    if (!warmUp && counted >= limit) break

    index += 1
  }

  return { rounds, damage, killed, escaped: !killed, misses, counted, limit }
}

function fightMedalsOf(fight: FightResult, boss: Boss): FightMedal[] {
  if (!fight.killed) return []

  const medals: FightMedal[] = []
  const last = fight.rounds.at(-1)
  const beforeLast = fight.rounds.length >= 2 ? fight.rounds.at(-2)?.hp ?? boss.hp : boss.hp
  const triples = fight.rounds.filter(round => isTriple(round.reels)).length

  if (fight.counted >= fight.limit) medals.push('clutch')
  if (fight.rounds.every(round => round.reels.some(Boolean))) medals.push('flawless')
  if (fight.rounds.length === 1) medals.push('one-spin')
  if (triples >= 2) medals.push('triple-threat')
  if (last !== undefined && beforeLast > 0 && last.damage >= beforeLast * 2) medals.push('overkill')

  return medals
}

/** True while this save is on its first, unplayed warm-up fight. */
function warmUpFightOf(save: PetSave): boolean {
  const firstBoss = bossOf(1)

  return isStarterSave(save)
    && save.boss.name === firstBoss.name
    && save.boss.maxHp === firstBoss.maxHp
    && save.boss.hp === firstBoss.hp
}

/** One meaningful turn: work XP, one full boss fight and one possible charm drop. */
export function applyTurn(save: PetSave, actions: readonly Action[], seed: string, now: number): TurnResult | null {
  if (save.pendingCharm !== null) return null

  const workXp = workXpOf(actions)

  if (workXp === 0) return null

  const next = cloneSave(save)
  const warmUp = warmUpFightOf(save)
  const abilities = new Set(next.charm === null ? [] : charmAbilitiesOf(next.charm))
  const baseXp = workXp + activeXp(next.charm)
  const firstGain = gainXp(next.pet, baseXp)
  const boss = next.boss
  const fight = playFight(next.pet, next.charm, boss, seed, warmUp)
  const snackXp = abilities.has('snack') ? fight.misses * 2 : 0
  const snackGain = snackXp > 0 ? gainXp(next.pet, snackXp) : null
  const xp = baseXp + snackXp
  const leveled = firstGain.leveled || snackGain?.leveled === true
  const evolved = firstGain.formed || snackGain?.formed === true
  const killed = fight.killed
  const escaped = fight.escaped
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
  } else {
    next.boss = { ...bossOf(boss.depth), retry: true }
  }

  if (killed) {
    next.record.wins += 1
    next.record.streak += 1
    next.record.bestStreak = Math.max(next.record.bestStreak, next.record.streak)

    if (boss.champion) next.record.champions += 1
    if (drop?.rarity === 'mythic') next.record.mythics += 1
  } else {
    next.record.escapes += 1
    next.record.streak = 0
  }

  const medals = warmUp ? [] : fightMedalsOf(fight, boss)

  const last = fight.rounds.at(-1)
  const bossTitle = bossDisplayNameOf(boss.depth)
  const moment: Moment = killed
    ? {
        kind: 'boss-down',
        boss: bossTitle,
        nextBoss: bossDisplayNameOf(next.boss.depth),
        elite: boss.elite,
        champion: boss.champion,
        cycle: cycleOf(boss.depth),
        depth: next.boss.depth,
        mythic: drop?.rarity === 'mythic' ? drop.name : null,
      }
    : { kind: 'escape', boss: bossTitle, hpLeft: Math.max(0, last?.hp ?? boss.hp) }

  next.updatedAt = now

  return {
    save: next,
    strike: {
      damage: fight.damage,
      reels: last === undefined ? [false, false, false] : last.reels,
      style: next.charm?.style ?? null,
      note: roundNotesTextOf(fight.rounds),
      xp,
      leveled,
      evolved,
      form: evolved ? stageOf(next.pet.level) : null,
      killed,
      escaped,
      drop,
      bossName: boss.name,
      bossStartHp: boss.hp,
      bossMaxHp: boss.maxHp,
      bossDepth: boss.depth,
      spinLimit: fight.limit,
      rolls: fight.rounds.length,
      rounds: fight.rounds,
      medals,
      warmUp,
      moment,
    },
    drop,
  }
}

/**
 * Equip one charm. The old charm is replaced and fused into permanent power,
 * so swapping builds never wastes it. There is no inventory.
 */
export function equipCharm(save: PetSave, charm: Charm, now: number): PetSave {
  const next = cloneSave(save)
  const old = save.charm

  if (old !== null) next.pet.keepsakes += fuseValueOf(old)

  next.charm = { ...charm }
  next.pendingCharm = null
  next.updatedAt = now

  return next
}

/**
 * Redraw swaps a waiting charm for a fresh one of the same rarity and cycle.
 * Each drop can be redrawn once; the new charm carries the redrawn mark.
 */
export function redrawCharm(save: PetSave, seed: string, now: number): PetSave {
  const drop = save.pendingCharm

  if (drop === null || drop.redrawn === true) return save

  const next = cloneSave(save)
  next.pendingCharm = redrawCharmOf(drop, seed)
  next.updatedAt = now

  return next
}

export type SpinPreview = {
  /** Average damage per spin with the equipped charm right now. */
  now: number
  /** Average damage per spin if the waiting charm is equipped. */
  equip: number
  /** Average damage per spin if the waiting charm is fused instead. */
  fuse: number
}

/** Expected damage per spin now, if the waiting charm is equipped, and if it is fused. */
export function spinPreviewOf(save: PetSave, drop: Charm): SpinPreview {
  const nowPower = attackPowerOf(save.pet, activePower(save.charm))
  const equipPower = powerIfEquipped(save, drop)
  const fusePower = powerIfFused(save, drop)

  return {
    now: Math.round(expectedSpinDamageOf(nowPower, save.charm)),
    equip: Math.round(expectedSpinDamageOf(equipPower, drop)),
    fuse: Math.round(expectedSpinDamageOf(fusePower, save.charm)),
  }
}

/** Attack power if the waiting charm is equipped (its old charm is fused too). */
function powerIfEquipped(save: PetSave, drop: Charm): number {
  const refund = save.charm === null ? 0 : fuseValueOf(save.charm)

  return attackPowerOf({ ...save.pet, keepsakes: save.pet.keepsakes + refund }, activePower(drop))
}

/** Attack power if the waiting charm is fused instead. */
function powerIfFused(save: PetSave, drop: Charm): number {
  return attackPowerOf({ ...save.pet, keepsakes: save.pet.keepsakes + fuseValueOf(drop) }, activePower(save.charm))
}

function winChanceWithPower(save: PetSave, power: number, charm: Charm | null): number {
  const boss = save.boss

  return winChanceOf({
    hp: boss.hp,
    power,
    limit: bossSpinLimitOf(boss.depth, boss.retry),
    counted: boss.hits,
    charm,
    ignoreEscape: warmUpFightOf(save),
  })
}

/** Chance to beat the current boss with the equipped charm right now. */
export function currentWinChanceOf(save: PetSave): number {
  return winChanceWithPower(save, attackPowerOf(save.pet, activePower(save.charm)), save.charm)
}

export type WinPreview = {
  /** Win chance vs the current boss right now. */
  now: number
  /** Win chance if the waiting charm is equipped. */
  equip: number
  /** Win chance if the waiting charm is fused. */
  fuse: number
}

/** Win chance vs the current boss now, if the drop is equipped, and if it is fused. */
export function winPreviewOf(save: PetSave, drop: Charm): WinPreview {
  return {
    now: winChanceWithPower(save, attackPowerOf(save.pet, activePower(save.charm)), save.charm),
    equip: winChanceWithPower(save, powerIfEquipped(save, drop), drop),
    fuse: winChanceWithPower(save, powerIfFused(save, drop), save.charm),
  }
}

/** A probability as a whole percent, safe for odd numbers. */
export function winPercentOf(chance: number): number {
  if (!Number.isFinite(chance)) return 0

  return Math.round(Math.min(1, Math.max(0, chance)) * 100)
}

/** One plain line for the boss forecast in the panes. */
export function winPreviewTextOf(preview: WinPreview): string {
  return `Win chance vs this boss: ${winPercentOf(preview.now)}% → ${winPercentOf(preview.equip)}% if equipped · ${winPercentOf(preview.fuse)}% if fused`
}

/** Average damage per spin with the charm equipped right now. */
export function averageSpinOf(save: PetSave): number {
  return Math.round(expectedSpinDamageOf(attackPowerOf(save.pet, activePower(save.charm)), save.charm))
}

/** One plain line for the drop compare in the panes. */
export function spinPreviewTextOf(preview: SpinPreview): string {
  return `Avg spin: ${preview.now} → ${preview.equip} dmg if equipped · ${preview.fuse} dmg if fused`
}

/** Bank one work turn while a charm waits for a choice. Each turn keeps its own fight. */
export function queueWorkTurn(save: PetSave, actions: readonly Action[], seed: string, now: number): PetSave {
  if (save.pendingCharm === null || workXpOf(actions) === 0) return save
  if (save.queuedTurns.length >= MAX_QUEUED_TURNS) return save

  const next = cloneSave(save)

  next.queuedTurns.push({
    actions: actions.slice(-32).map(action => ({ ...action })),
    seed: seed.trim() === '' ? `queued:${now}` : seed.slice(0, 120),
    at: now,
  })
  next.updatedAt = now

  return next
}

export type QueuedResolution = {
  save: PetSave
  outcome: TurnResult | null
}

/**
 * Play banked work turns oldest first once the waiting charm is gone. Stops
 * early when a turn drops a new charm, so every drop still gets its own choice.
 */
export function resolveQueuedTurn(save: PetSave, now: number): QueuedResolution {
  if (save.queuedTurns.length === 0 || save.pendingCharm !== null) return { save, outcome: null }

  let current = cloneSave(save)
  let outcome: TurnResult | null = null

  while (current.queuedTurns.length > 0 && current.pendingCharm === null) {
    const turn = current.queuedTurns[0]

    if (turn === undefined) break

    current.queuedTurns = current.queuedTurns.slice(1)
    const result = applyTurn(current, turn.actions, turn.seed, now)

    if (result === null) break

    current = result.save
    outcome = result
  }

  return { save: current, outcome }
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
  if (isStarterSave(save)) {
    return { save, xp: 0, hours: 0, leveled: false, formed: false, stage: null }
  }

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
