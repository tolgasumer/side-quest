import type { Boss } from './types'

export const ELITE_EVERY = 5
export const BOSS_LIMIT = 12

const NAMES = [
  'The Dust Bunny',
  'The Sock Goblin',
  'The Vacuum Beast',
  'The Red Dot',
  'The Paper Bag',
  'The Thunder Cat',
  'The Squeaky Toy',
  'The Shiny Coin',
  'The Bath Monster',
  'The Nail Clipper',
  'The Empty Bowl',
  'The Cardboard Box',
  'The Hairball',
  'The Doorbell',
  'The Cucumber',
  'The Laser Pointer',
  'The Rain Cloud',
  'The Suitcase',
  'The Feather Duster',
  'The Last Treat',
] as const

export function bossHpOf(depth: number, elite: boolean): number {
  const base = 18 + depth * 6

  return elite ? Math.round(base * 1.35) : base
}

export function bossOf(depth: number): Boss {
  const safeDepth = Math.max(1, Math.floor(depth))
  const elite = safeDepth % ELITE_EVERY === 0
  const maxHp = bossHpOf(safeDepth, elite)
  const name = NAMES[(safeDepth - 1) % NAMES.length] ?? 'The Unknown Boss'

  return { name, depth: safeDepth, hp: maxHp, maxHp, elite, hits: 0 }
}

export function bossNameOf(depth: number): string {
  const safeDepth = Math.max(1, Math.floor(depth))

  return NAMES[(safeDepth - 1) % NAMES.length] ?? 'The Unknown Boss'
}
