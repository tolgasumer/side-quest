import type { Boss } from './types'

export const ELITE_EVERY = 5
export const CHAMPION_EVERY = 20
export const BOSS_LIMIT = 5
/** Hard safety cap on one auto-played fight, even with Guard and Lucky rolls. */
export const FIGHT_ROLL_CAP = 40
export const BOSS_MAX_DEPTH = 1_000_000
export const CYCLE_HP_STEP = 0.2
export const CYCLE_HP_CURVE = 0.006
export const CHAMPION_HP_MULT = 1.6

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

/** A face for each nemesis, with a small ASCII mark for glyph-limited terminals. */
const LOOKS: Record<string, { emoji: string; ascii: string }> = {
  'The Dust Bunny': { emoji: '🐇', ascii: '(\\/)' },
  'The Sock Goblin': { emoji: '🧦', ascii: '[>]' },
  'The Vacuum Beast': { emoji: '🌀', ascii: '[O]' },
  'The Red Dot': { emoji: '🔴', ascii: '(o)' },
  'The Paper Bag': { emoji: '🛍️', ascii: '[#]' },
  'The Thunder Cat': { emoji: '⚡', ascii: '/\\' },
  'The Squeaky Toy': { emoji: '🧸', ascii: '<8>' },
  'The Shiny Coin': { emoji: '🪙', ascii: '($)' },
  'The Bath Monster': { emoji: '🛁', ascii: '~o~' },
  'The Nail Clipper': { emoji: '✂️', ascii: '>-<' },
  'The Empty Bowl': { emoji: '🥣', ascii: '\\_/' },
  'The Cardboard Box': { emoji: '📦', ascii: '[ ]' },
  'The Hairball': { emoji: '🧶', ascii: '@~@' },
  'The Doorbell': { emoji: '🔔', ascii: '[!]' },
  'The Cucumber': { emoji: '🥒', ascii: '===' },
  'The Laser Pointer': { emoji: '🔺', ascii: '--o' },
  'The Rain Cloud': { emoji: '🌧️', ascii: '~~~' },
  'The Suitcase': { emoji: '🧳', ascii: '[=]' },
  'The Feather Duster': { emoji: '🪶', ascii: '///' },
  'The Last Treat': { emoji: '🍖', ascii: '(o)' },
}

export function bossGlyph(name: string, ascii = false): string {
  const look = LOOKS[name]

  return ascii ? look?.ascii ?? '[?]' : look?.emoji ?? '❓'
}

export function cycleOf(depth: number): number {
  const safeDepth = Math.max(1, Math.floor(depth))

  return Math.floor((safeDepth - 1) / CHAMPION_EVERY) + 1
}

export function isChampionDepth(depth: number): boolean {
  const safeDepth = Math.max(1, Math.floor(depth))

  return safeDepth % CHAMPION_EVERY === 0
}

export function bossHpOf(depth: number, elite: boolean, champion = false): number {
  const safeDepth = Math.max(1, Math.floor(depth))
  const cycles = cycleOf(safeDepth) - 1
  const cycleScale = 1 + cycles * CYCLE_HP_STEP + cycles * cycles * CYCLE_HP_CURVE
  const base = Math.round((20 + safeDepth * 8) * cycleScale)

  if (champion) return Math.round(base * CHAMPION_HP_MULT)

  return elite ? Math.round(base * 1.35) : base
}

export function bossOf(depth: number): Boss {
  const safeDepth = Math.min(BOSS_MAX_DEPTH, Math.max(1, Math.floor(depth)))
  const champion = isChampionDepth(safeDepth)
  const elite = safeDepth % ELITE_EVERY === 0
  const maxHp = bossHpOf(safeDepth, elite, champion)
  const name = NAMES[(safeDepth - 1) % NAMES.length] ?? 'The Unknown Boss'

  return { name, depth: safeDepth, champion, hp: maxHp, maxHp, elite, hits: 0, retry: false }
}

/** A plain next-goal line for a champion, or for the boss right before one. */
export function bossMilestoneOf(depth: number, champion = false): string | null {
  const safeDepth = Math.max(1, Math.floor(depth))
  const cycle = cycleOf(safeDepth)

  if (champion) return `Champion drop · 10% mythic · clear for Cycle ${cycle + 1}`
  if ((safeDepth + 1) % CHAMPION_EVERY === 0) return `Next boss is the Cycle ${cycle} champion`

  return null
}

export function bossNameOf(depth: number): string {
  const safeDepth = Math.max(1, Math.floor(depth))

  return NAMES[(safeDepth - 1) % NAMES.length] ?? 'The Unknown Boss'
}

/** How many normal hits are needed to finish the current boss. */
export function hitsLeftOf(hp: number, power: number): number {
  if (!Number.isFinite(hp) || hp <= 0) return 0

  return Math.ceil(hp / Math.max(1, power))
}
