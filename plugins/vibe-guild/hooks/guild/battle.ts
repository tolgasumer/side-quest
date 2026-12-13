import { CLASS_MOVES, CLASS_ORDER, beats } from './classes'
import { activePower, activeTie, activeXp } from './loot'
import { rollOf } from './rng'
import type { Battle, ClassName, Hero, Rival } from './types'

export const ELITE_EVERY = 5

/** The rival is a class and a power; the work engine never needs the old cast. */
export function rivalOf(seed: string, level: number): Rival {
  const className = CLASS_ORDER[Math.floor(rollOf(`${seed}:rival-class`) * CLASS_ORDER.length)] ?? 'Warrior'
  const elite = level > 0 && level % ELITE_EVERY === 0
  const base = 5 + level * 2 + Math.floor(level / 2) + Math.floor(rollOf(`${seed}:rival-power`) * 2) + (elite ? 2 : 0)

  return { className, power: base, elite }
}

export function battleOf(hero: Hero, lean: ClassName | null, seed: string): Battle {
  const rival = rivalOf(seed, hero.level)
  const leanPower = lean === hero.className ? 1 : 0
  const heroPower = hero.power + activePower(hero.charm, hero.className) + leanPower
  const heroEdge = beats(hero.className, rival.className) ? 3 : 0
  const rivalEdge = beats(rival.className, hero.className) ? 3 : 0
  const heroTotal = heroPower + heroEdge
  const rivalTotal = rival.power + rivalEdge
  const heroTie = hero.className === 'Rogue' || activeTie(hero.charm, hero.className)

  const won = heroTotal !== rivalTotal ? heroTotal > rivalTotal : heroTie
  const xp = won ? 2 + activeXp(hero.charm, hero.className) : 1
  const line = `${hero.className} ${CLASS_MOVES[hero.className]} ${heroTotal} vs ${rival.className} ${CLASS_MOVES[rival.className]} ${rivalTotal}`

  return { won, rival, heroPower: heroTotal, rivalPower: rivalTotal, xp, line }
}
