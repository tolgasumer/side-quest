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
  'The Grumpy Mushroom': 'slippery',
  'The Stone Hand': 'stubborn',
  'The Watching Eye': 'slippery',
  'The Rattlebones': 'stubborn',
  'The Flame Skull': 'slippery',
  'The Hungry Plant': 'stubborn',
  'The Hedge Wizard': 'slippery',
  'The Pocket Demon': 'stubborn',
  'The Garden Snake': 'stubborn',
  'The Sleepy Ogre': 'plain',
  'The Snow Golem': 'slippery',
  'The Moss Troll': 'stubborn',
  'The Hearth Fire': 'slippery',
  'The Pebble Titan': 'stubborn',
  'The Bubble Wave': 'slippery',
  'The Violet Gazer': 'stubborn',
  'The Garden Dragon': 'slippery',
  'The Bone King': 'stubborn',
}

const NAMES = [
  'The Sleepy Zombie',
  'The Grumpy Mushroom',
  'The Stone Hand',
  'The Watching Eye',
  'The Blanket Ghost',
  'The Rattlebones',
  'The Flame Skull',
  'The Hungry Plant',
  'The Hedge Wizard',
  'The Pocket Demon',
  'The Garden Snake',
  'The Sleepy Ogre',
  'The Snow Golem',
  'The Moss Troll',
  'The Hearth Fire',
  'The Pebble Titan',
  'The Bubble Wave',
  'The Violet Gazer',
  'The Garden Dragon',
  'The Bone King',
] as const

const INTROS: Record<string, string> = {
  'The Sleepy Zombie': 'It shuffles in for a snack.',
  'The Grumpy Mushroom': 'It is grumpy and ready to pop.',
  'The Stone Hand': 'It just wants a high five.',
  'The Watching Eye': 'It never blinks first.',
  'The Blanket Ghost': 'It hides under the covers.',
  'The Rattlebones': 'Its bones clatter a tune.',
  'The Flame Skull': 'Its smile glows in the dark.',
  'The Hungry Plant': 'It is always ready for lunch.',
  'The Hedge Wizard': 'It knows one very small spell.',
  'The Pocket Demon': 'It makes tiny trouble.',
  'The Garden Snake': 'It gives the garden a squeeze.',
  'The Sleepy Ogre': 'It yawns and the ground shakes.',
  'The Snow Golem': 'It brings a little frost.',
  'The Moss Troll': 'It is covered in soft green moss.',
  'The Hearth Fire': 'It loves a warm spot.',
  'The Bubble Wave': 'It splashes before it strikes.',
  'The Pebble Titan': 'It is mostly rock and grump.',
  'The Violet Gazer': 'It stares from a purple mist.',
  'The Garden Dragon': 'It guards the flower beds.',
  'The Bone King': 'It rules the whole little dungeon.',
}

/** A face for each nemesis, with a small ASCII mark for glyph-limited terminals. */
const LOOKS: Record<string, { emoji: string; ascii: string }> = {
  'The Sleepy Zombie': { emoji: '🧟', ascii: 'zZz' },
  'The Grumpy Mushroom': { emoji: '🍄', ascii: '[m]' },
  'The Stone Hand': { emoji: '✋', ascii: '[h]' },
  'The Watching Eye': { emoji: '👁️', ascii: '(o)' },
  'The Blanket Ghost': { emoji: '👻', ascii: '[g]' },
  'The Rattlebones': { emoji: '🦴', ascii: 'x_x' },
  'The Flame Skull': { emoji: '💀', ascii: '(^)' },
  'The Hungry Plant': { emoji: '🌿', ascii: '>W<' },
  'The Hedge Wizard': { emoji: '🧙', ascii: '[^]' },
  'The Pocket Demon': { emoji: '😈', ascii: '>:)' },
  'The Garden Snake': { emoji: '🐍', ascii: '~s~' },
  'The Sleepy Ogre': { emoji: '👹', ascii: '-_-' },
  'The Snow Golem': { emoji: '❄️', ascii: '*_*' },
  'The Moss Troll': { emoji: '🧌', ascii: '[T]' },
  'The Hearth Fire': { emoji: '🔥', ascii: '^w^' },
  'The Bubble Wave': { emoji: '🌊', ascii: '~~~' },
  'The Pebble Titan': { emoji: '🪨', ascii: '/^\\' },
  'The Violet Gazer': { emoji: '🔮', ascii: '(@)' },
  'The Garden Dragon': { emoji: '🐉', ascii: '<^>' },
  'The Bone King': { emoji: '👑', ascii: '[*]' },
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
