export type Slot = 'hand' | 'armor' | 'trinket' | 'pet'
export type Tier = 'common' | 'rare' | 'epic' | 'legendary'
export type Tab = 'hero' | 'inventory' | 'log'

export type PerkKind = 'tests' | 'drops' | 'guard' | 'damage' | 'gold' | 'health'

/** One effect an item carries. `amount` is a percentage for tests, drops and gold, else a flat number. */
export type Perk = { kind: PerkKind; amount: number }

export type Item = {
  id: string
  name: string
  slot: Slot
  tier: Tier
  glyph: string
  ascii: string
  perk: Perk
}

export type Owned = { itemId: string; at: number; isNew: boolean }

export type LogEntry = { at: number; text: string }

export type Stats = {
  edits: number
  linesDeleted: number
  testsGreen: number
  testsRed: number
  commits: number
  rolls: number
  foes: number
  deaths: number
  actions: number
  drops: number
}

export type Encounter = { foe: string; hp: number; maxHp: number; round: number }

export type Save = {
  schemaVersion: number
  hero: { name: string; level: number; xp: number; gold: number; hp: number }
  equipped: Record<Slot, string | null>
  inventory: Owned[]
  stats: Stats
  streak: number
  guard: number
  encounter: Encounter | null
  log: LogEntry[]
  createdAt: number
  updatedAt: number
}

export type ActionKind = 'edit' | 'delete' | 'test-green' | 'test-red' | 'commit' | 'bash' | 'turn'

export type Action = {
  kind: ActionKind
  tool: string
  lines: number
  isNight: boolean
  at: number
  seed: string
}

export type Outcome = {
  save: Save
  notes: string[]
  isLevelUp: boolean
  isLegendary: boolean
}

export type ToolEvent = {
  tool: string
  command: string
  filePath: string
  oldText: string
  newText: string
  edits: readonly { old?: string; next?: string }[]
  isError: boolean
  at: number
}
