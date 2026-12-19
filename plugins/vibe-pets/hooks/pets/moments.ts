import { OFFLINE_XP_CAP, petNameOf } from './pet'
import type { Moment, PetSave } from './types'

export const RETURN_AFTER_MS = 8 * 60 * 60 * 1000

/** A warm line for a pet you have not seen in a while. */
export function greetingOf(save: PetSave, now: number): string | null {
  const fresh = save.pet.level <= 1 && save.boss.depth <= 1 && save.charm === null

  if (fresh || now - save.updatedAt < RETURN_AFTER_MS) return null

  return `${petNameOf(save.pet)} missed you.`
}

/** A returning owner sees the nap reward instead of the plain missed-you line. */
export function offlineGreetingOf(petName: string, xp: number, hours: number, stage: string | null): string {
  const span = hours >= OFFLINE_XP_CAP ? `${OFFLINE_XP_CAP}h+` : `${hours}h`
  const form = stage === null ? '' : ` · ${stage.toUpperCase()} form`

  return `${petName} napped ${span}: +${xp} XP${form}.`
}

/** The one banner a turn earns. Keep this the only place that formats it. */
export function momentTextOf(moment: Moment): string {
  if (moment.kind === 'boss-down') {
    const head = moment.champion ? 'CHAMPION DOWN' : moment.elite ? 'ELITE DOWN' : 'BOSS DOWN'
    const tail = moment.champion ? `Cycle ${moment.cycle + 1} begins` : `next: ${moment.nextBoss}`

    return moment.mythic === null
      ? `${head} · ${moment.boss} · ${tail}`
      : `${head} · MYTHIC! ${moment.mythic} · ${tail}`
  }

  if (moment.kind === 'escape') return `BOSS ESCAPED · ${moment.boss} · rematch`
  if (moment.kind === 'evolve') return `NEW FORM · ${moment.stage.toUpperCase()}`
  if (moment.kind === 'triple') return '✦✦✦ TRIPLE! ✦✦✦'
  if (moment.kind === 'finish') return `FINISH IT · ${moment.hp} HP left`
  if (moment.kind === 'rematch') return `REMATCH · ${moment.boss}`

  return `BIG TURN · +${moment.xp} XP`
}

export type MomentTone = 'success' | 'warning' | 'suggestion' | undefined

export function momentToneOf(moment: Moment): MomentTone {
  if (moment.kind === 'boss-down') return moment.elite || moment.mythic !== null ? 'warning' : 'success'
  if (moment.kind === 'full-turn') return 'success'
  if (moment.kind === 'finish' || moment.kind === 'rematch') return 'suggestion'

  return 'warning'
}
