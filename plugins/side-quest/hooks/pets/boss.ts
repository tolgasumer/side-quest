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
export const MAX_QUEUED_TURNS = 8
export const REMATCH_SPINS = 2

export type CycleTheme = {
  name: string
  accent: string
}

/** Repeating five-cycle look: cycle 1 is plain, then four named themes. */
const CYCLE_THEMES: readonly CycleTheme[] = [
  { name: '', accent: '#ffd66b' },
  { name: 'Frosted', accent: '#8fc7ff' },
  { name: 'Moonlit', accent: '#c6a8ff' },
  { name: 'Ember', accent: '#ff8b9a' },
  { name: 'Emerald', accent: '#8ee6a8' },
]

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

const INTROS: Record<string, readonly string[]> = {
  'The Sleepy Zombie': ['It shuffles in for a snack.', 'It takes a slow, sleepy bow.'],
  'The Grumpy Mushroom': ['It is grumpy and ready to pop.', 'It stomps its little cap in the dirt.'],
  'The Stone Hand': ['It just wants a high five.', 'It waves one heavy finger hello.'],
  'The Watching Eye': ['It never blinks first.', 'It follows every spin with a stare.'],
  'The Blanket Ghost': ['It hides under the covers.', 'It peeks out and rattles its sheet.'],
  'The Rattlebones': ['Its bones clatter a tune.', 'It taps a little rib-cage beat.'],
  'The Flame Skull': ['Its smile glows in the dark.', 'It grins and showers tiny sparks.'],
  'The Hungry Plant': ['It is always ready for lunch.', 'It snaps its leaves and waits.'],
  'The Hedge Wizard': ['It knows one very small spell.', 'It twirls a twig and mutters.'],
  'The Pocket Demon': ['It makes tiny trouble.', 'It giggles from a coat pocket.'],
  'The Garden Snake': ['It gives the garden a squeeze.', 'It coils around the flower pots.'],
  'The Sleepy Ogre': ['It yawns and the ground shakes.', 'It rubs its eyes and sits down slow.'],
  'The Snow Golem': ['It brings a little frost.', 'It shakes snow from its round shoulders.'],
  'The Moss Troll': ['It is covered in soft green moss.', 'It stomps in with a leafy hat.'],
  'The Hearth Fire': ['It loves a warm spot.', 'It crackles and leans toward the hearth.'],
  'The Bubble Wave': ['It splashes before it strikes.', 'It wobbles, pops a bubble, and grins.'],
  'The Pebble Titan': ['It is mostly rock and grump.', 'It rolls a pebble between its fists.'],
  'The Violet Gazer': ['It stares from a purple mist.', 'It blinks once and the mist swirls.'],
  'The Garden Dragon': ['It guards the flower beds.', 'It curls its tail around the tulips.'],
  'The Bone King': ['It rules the whole little dungeon.', 'It taps its crown and takes the floor.'],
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

/** The repeating five-cycle theme for a cycle. */
export function cycleThemeOf(cycle: number): CycleTheme {
  const safeCycle = Math.max(1, Math.floor(Number.isFinite(cycle) ? cycle : 1))
  const index = (safeCycle - 1) % CYCLE_THEMES.length

  return CYCLE_THEMES[index] ?? CYCLE_THEMES[0]!
}

export function cycleAccentOf(cycle: number): string {
  return cycleThemeOf(cycle).accent
}

/** "The Stone Hand" in cycle 2 reads "The Frosted Stone Hand". */
export function themedBossNameOf(name: string, cycle: number): string {
  const theme = cycleThemeOf(cycle).name

  if (theme === '') return name

  return name.startsWith('The ') ? `The ${theme} ${name.slice(4)}` : `${theme} ${name}`
}

/** Display name for the boss at a depth; canonical names still drive traits and glyphs. */
export function bossDisplayNameOf(depth: number): string {
  return themedBossNameOf(bossNameOf(depth), cycleOf(depth))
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
  const lines = INTROS[bossNameOf(depth)]

  if (lines === undefined || lines.length === 0) return 'It is blocking the way.'

  const index = (cycleOf(depth) - 1) % lines.length

  return lines[index] ?? 'It is blocking the way.'
}

/** Counted spins allowed in one fight; a rematch after an escape gets +2. */
export function bossSpinLimitOf(depth: number, retry = false): number {
  return bossTraitOf(depth).spins + (retry ? REMATCH_SPINS : 0)
}

export function bossSpinsLeftOf(boss: Pick<Boss, 'depth' | 'retry' | 'hits'>): number {
  return Math.max(0, bossSpinLimitOf(boss.depth, boss.retry) - boss.hits)
}

export function bossTraitLineOf(depth: number, retry = false): string {
  const trait = bossTraitOf(depth)

  return `${trait.name} · ${trait.rule}${retry ? ` (rematch +${REMATCH_SPINS} spins)` : ''}`
}

/** How many normal hits are needed to finish the current boss. */
export function hitsLeftOf(hp: number, power: number): number {
  if (!Number.isFinite(hp) || hp <= 0) return 0

  return Math.ceil(hp / Math.max(1, power))
}
