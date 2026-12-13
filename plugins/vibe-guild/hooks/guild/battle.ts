import { CLASS_MOVES, CLASS_ORDER } from './classes'
import { activeLuck, activePower, activeTie, activeXp } from './loot'
import { rollOf } from './rng'
import type { Battle, ClassName, Hero, Rival } from './types'

export const ELITE_EVERY = 5
export const REEL_COUNT = 3
export const REEL_BASE = 0.5
export const REEL_LUCK_CAP = 0.75
export const RIVAL_GUARD = 3
export const GUARD_STEP = 6

/** The rival is a class and a power; the work engine never needs the old cast. */
export function rivalOf(seed: string, level: number): Rival {
  const className = CLASS_ORDER[Math.floor(rollOf(`${seed}:rival-class`) * CLASS_ORDER.length)] ?? 'Warrior'
  const elite = level > 0 && level % ELITE_EVERY === 0
  const base = 5 + level * 2 + Math.floor(level / 2) + RIVAL_GUARD + Math.floor(level / GUARD_STEP) + (elite ? 2 : 0)

  return { className, power: base, elite }
}

export function battleOf(hero: Hero, lean: ClassName | null, seed: string): Battle {
  const rival = rivalOf(seed, hero.level)
  const leanPower = lean === hero.className ? 1 : 0
  const chance = Math.min(REEL_LUCK_CAP, REEL_BASE + activeLuck(hero.charm, hero.className))
  let reels = [0, 1, 2].map(index => rollOf(`${seed}:reel:${index}`) < chance) as [boolean, boolean, boolean]
  let reelBonus = reels.filter(hit => hit).length
  let note: string | null = null

  if (hero.className === 'Warrior') {
    if (reelBonus === REEL_COUNT) {
      reelBonus = 6
      note = 'TRIPLE x2'
    }
  } else if (hero.className === 'Rogue') {
    const blank = reels.findIndex(hit => !hit)

    if (blank !== -1) {
      reels[blank] = rollOf(`${seed}:reel:${blank}:reroll`) < chance
      reelBonus = reels.filter(hit => hit).length
      note = 'REROLL'
    }
  } else {
    reels[0] = true
    reelBonus = reels.filter(hit => hit).length
    note = 'WILD'
  }

  const heroPower = hero.power + activePower(hero.charm, hero.className) + leanPower + reelBonus
  const heroTotal = heroPower
  const rivalTotal = rival.power
  const heroTie = hero.className === 'Rogue' || activeTie(hero.charm, hero.className)

  const won = heroTotal !== rivalTotal ? heroTotal > rivalTotal : heroTie
  const xp = won ? 2 + activeXp(hero.charm, hero.className) : 1
  const line = `${hero.className} ${CLASS_MOVES[hero.className]} ${heroTotal} vs ${rival.className} ${CLASS_MOVES[rival.className]} ${rivalTotal}`

  return {
    won,
    heroClass: hero.className,
    rival,
    heroPower: heroTotal,
    rivalPower: rivalTotal,
    xp,
    line,
    reels,
    reelBonus,
    hitChance: chance,
    note,
  }
}
