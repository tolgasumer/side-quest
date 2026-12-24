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

export type BossTraitId = 'plain' | 'slippery' | 'stubborn'

export type BossTrait = {
  id: BossTraitId
  name: string
  rule: string
  spins: number
}

const TRAITS: Record<BossTraitId, BossTrait> = {
  plain: { id: 'plain', name: 'Steady', rule: 'escapes at 5 spins', spins: 5 },
  slippery: { id: 'slippery', name: 'Slippery', rule: 'escapes at 4 spins', spins: 4 },
  stubborn: { id: 'stubborn', name: 'Stubborn', rule: 'escapes at 6 spins', spins: 6 },
}

const TRAIT_NAMES: Record<string, BossTraitId> = {
  'The Sock Goblin': 'slippery',
  'The Vacuum Beast': 'stubborn',
  'The Red Dot': 'slippery',
  'The Paper Bag': 'plain',
  'The Thunder Cat': 'stubborn',
  'The Squeaky Toy': 'slippery',
  'The Shiny Coin': 'stubborn',
  'The Bath Monster': 'slippery',
  'The Nail Clipper': 'stubborn',
  'The Empty Bowl': 'stubborn',
  'The Cardboard Box': 'plain',
  'The Hairball': 'slippery',
  'The Doorbell': 'stubborn',
  'The Cucumber': 'slippery',
  'The Laser Pointer': 'stubborn',
  'The Rain Cloud': 'slippery',
  'The Suitcase': 'stubborn',
  'The Feather Duster': 'slippery',
  'The Last Treat': 'stubborn',
}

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

const INTROS: Record<string, string> = {
  'The Dust Bunny': 'Small, soft, and in your way.',
  'The Sock Goblin': 'It has one of every sock.',
  'The Vacuum Beast': 'The floor belongs to it.',
  'The Red Dot': 'It moves when you look away.',
  'The Paper Bag': 'It rustles when you get close.',
  'The Thunder Cat': 'It purrs like a storm.',
  'The Squeaky Toy': 'Every step is a squeak.',
  'The Shiny Coin': 'It always lands on tails.',
  'The Bath Monster': 'It lives in the bubbles.',
  'The Nail Clipper': 'It trims your patience.',
  'The Empty Bowl': 'It wants one more treat.',
  'The Cardboard Box': 'It is bigger on the inside.',
  'The Hairball': 'It came from the drain.',
  'The Doorbell': 'It rings at the worst time.',
  'The Cucumber': 'It is waiting behind you.',
  'The Laser Pointer': 'It never stays still.',
  'The Rain Cloud': 'It only rains on you.',
  'The Suitcase': 'It packed your socks.',
  'The Feather Duster': 'It tickles back.',
  'The Last Treat': 'It saved the best bite for last.',
}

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
  const base = Math.round((20 + safeDepth * 16) * cycleScale)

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

/** A visible personality trait that changes the escape budget for this boss. */
export function bossTraitOf(depth: number): BossTrait {
  const id = TRAIT_NAMES[bossNameOf(depth)] ?? 'plain'

  return TRAITS[id]
}

export function bossIntroOf(depth: number): string {
  return INTROS[bossNameOf(depth)] ?? 'It is blocking the way.'
}

/** Counted spins allowed in one fight; a rematch after an escape gets +1. */
export function bossSpinLimitOf(depth: number, retry = false): number {
  return bossTraitOf(depth).spins + (retry ? 1 : 0)
}

export function bossSpinsLeftOf(boss: Pick<Boss, 'depth' | 'retry' | 'hits'>): number {
  return Math.max(0, bossSpinLimitOf(boss.depth, boss.retry) - boss.hits)
}

export function bossTraitLineOf(depth: number, retry = false): string {
  const trait = bossTraitOf(depth)
  const limit = bossSpinLimitOf(depth, retry)

  return `${trait.name} · escapes at ${limit} spin${limit === 1 ? '' : 's'}${retry ? ' (rematch +1)' : ''}`
}

/** How many normal hits are needed to finish the current boss. */
export function hitsLeftOf(hp: number, power: number): number {
  if (!Number.isFinite(hp) || hp <= 0) return 0

  return Math.ceil(hp / Math.max(1, power))
}
