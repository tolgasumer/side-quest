import type { Item, Save, Slot, Tier } from './types'

export const ITEMS: readonly Item[] = [
  // Main hand
  { id: 'rusty-wrench', name: 'Rusty Wrench', slot: 'hand', tier: 'common', glyph: '🔧', ascii: 'w', perk: { kind: 'damage', amount: 2 } },
  { id: 'grep-blade', name: 'Grep Blade', slot: 'hand', tier: 'rare', glyph: '🗡️', ascii: 'g', perk: { kind: 'damage', amount: 4 } },
  { id: 'refactor-hammer', name: 'Refactor Hammer', slot: 'hand', tier: 'epic', glyph: '🔨', ascii: 'h', perk: { kind: 'damage', amount: 7 } },
  { id: 'reapers-scythe', name: "Reaper's Scythe", slot: 'hand', tier: 'legendary', glyph: '⚔️', ascii: 'S', perk: { kind: 'damage', amount: 11 } },

  // Armor and shield
  { id: 'denim-apron', name: 'Denim Apron', slot: 'armor', tier: 'common', glyph: '🥼', ascii: 'a', perk: { kind: 'health', amount: 10 } },
  { id: 'ci-cuirass', name: 'CI Cuirass', slot: 'armor', tier: 'rare', glyph: '🛡️', ascii: 'c', perk: { kind: 'health', amount: 20 } },
  { id: 'aegis-of-types', name: 'Aegis of Types', slot: 'armor', tier: 'epic', glyph: '💎', ascii: 'A', perk: { kind: 'health', amount: 35 } },
  { id: 'cowl-of-the-night-owl', name: 'Cowl of the Night Owl', slot: 'armor', tier: 'legendary', glyph: '🦉', ascii: 'O', perk: { kind: 'guard', amount: 1 } },

  // Trinket
  { id: 'coffee-charm', name: 'Coffee Charm', slot: 'trinket', tier: 'common', glyph: '☕', ascii: 'k', perk: { kind: 'gold', amount: 10 } },
  { id: 'sticky-note-ward', name: 'Sticky Note Ward', slot: 'trinket', tier: 'common', glyph: '📝', ascii: 'n', perk: { kind: 'health', amount: 5 } },
  { id: 'rubber-duck', name: 'Rubber Duck', slot: 'trinket', tier: 'rare', glyph: '🦆', ascii: 'd', perk: { kind: 'drops', amount: 5 } },
  { id: 'linters-eye', name: "Linter's Eye", slot: 'trinket', tier: 'epic', glyph: '👁️', ascii: 'e', perk: { kind: 'drops', amount: 10 } },
  { id: 'semicolon-talisman', name: 'Semicolon Talisman', slot: 'trinket', tier: 'epic', glyph: '❣️', ascii: 's', perk: { kind: 'gold', amount: 25 } },
  { id: 'compiler-sigil', name: 'Compiler Sigil', slot: 'trinket', tier: 'legendary', glyph: '🔯', ascii: 'X', perk: { kind: 'tests', amount: 25 } },

  // Companion pet
  { id: 'desk-moth', name: 'Desk Moth', slot: 'pet', tier: 'common', glyph: '🦋', ascii: 'm', perk: { kind: 'drops', amount: 2 } },
  { id: 'compile-cricket', name: 'Compile Cricket', slot: 'pet', tier: 'common', glyph: '🦗', ascii: 'q', perk: { kind: 'gold', amount: 5 } },
  { id: 'stack-trace-ferret', name: 'Stack Trace Ferret', slot: 'pet', tier: 'rare', glyph: '🦦', ascii: 'f', perk: { kind: 'damage', amount: 3 } },
  { id: 'cache-falcon', name: 'Cache Falcon', slot: 'pet', tier: 'rare', glyph: '🦅', ascii: 'F', perk: { kind: 'gold', amount: 15 } },
  { id: 'merge-owl', name: 'Merge Owl', slot: 'pet', tier: 'epic', glyph: '🦉', ascii: 'M', perk: { kind: 'tests', amount: 15 } },
  { id: 'rubber-duck-prime', name: 'Rubber Duck Prime', slot: 'pet', tier: 'legendary', glyph: '🐉', ascii: 'D', perk: { kind: 'drops', amount: 15 } },
]

export const FOES: readonly string[] = [
  'Gutter Slime',
  'Off-By-One Imp',
  'Merge Conflict Wraith',
  'Null Pointer Hydra',
  'Legacy Golem',
  'Flaky Test Specter',
  'YAML Dragon',
  'Dependency Kraken',
]

export const SLOT_LABELS: Record<Slot, string> = {
  hand: 'Main hand',
  armor: 'Armor',
  trinket: 'Trinket',
  pet: 'Companion',
}

export const TIER_LABELS: Record<Tier, string> = {
  common: 'common',
  rare: 'rare',
  epic: 'epic',
  legendary: 'legendary',
}

export const TIER_COLORS: Record<Tier, string> = {
  common: 'inactive',
  rare: 'suggestion',
  epic: 'claude',
  legendary: 'warning',
}

export const TIER_GOLD: Record<Tier, number> = {
  common: 10,
  rare: 40,
  epic: 150,
  legendary: 600,
}

export function itemOf(id: string | null | undefined): Item | null {
  if (!id) return null

  return ITEMS.find(candidate => candidate.id === id) ?? null
}

export function itemsOfSlot(slot: Slot): readonly Item[] {
  return ITEMS.filter(item => item.slot === slot)
}

export function itemsOfTier(slot: Slot, tier: Tier): readonly Item[] {
  return ITEMS.filter(item => item.slot === slot && item.tier === tier)
}

/** The sprite for a level band. Three bands, so growth reads at a glance without a spritesheet. */
export function spriteOf(level: number): readonly string[] {
  if (level >= 25) {
    return [
      '  ╱╲   ╱╲  ',
      ' ╭┴─╮ ╭─┴╮ ',
      ' │  ◉ ◉  │ ',
      ' ╰┬──┴──┬╯ ',
      '  ⚔  ▣  ⚔  ',
    ]
  }

  if (level >= 10) {
    return [
      '   ╭───╮   ',
      ' ╭─┤ ◉ ├─╮ ',
      ' │ │   │ │ ',
      ' ╰─┴─┬─┴─╯ ',
      '    ⚔ ▣    ',
    ]
  }

  return [
    '   ╭───╮   ',
    '   │ ◉ │   ',
    ' ╭─┴───┴─╮ ',
    ' │  ▣ ⚔  │ ',
    ' ╰───────╯ ',
  ]
}

/** The class follows what the hero actually does most. */
export function classOf(save: Save): string {
  const tests = save.stats.testsGreen * 2 + save.streak
  const reaping = Math.floor(save.stats.linesDeleted / 40)
  const nights = save.stats.commits * 2
  const tinkering = Math.floor(save.stats.edits / 15)
  const best = Math.max(tests, reaping, nights, tinkering)

  if (best === 0) return 'Wanderer'
  if (best === tests) return 'Type-Paladin'
  if (best === reaping) return 'Reaper'
  if (best === nights) return 'Night Owl'

  return 'Tinker'
}
