export type ClassName = 'Warrior' | 'Rogue' | 'Mage'
export type Rarity = 'common' | 'rare' | 'epic' | 'mythic'
export type ActionKind = 'edit' | 'delete' | 'test-green' | 'test-red' | 'commit' | 'bash'

/** One work deed read from a tool call. */
export type Action = {
  kind: ActionKind
  tool: string
  lines: number
  at: number
  seed: string
}

/** The tool call a hook sees. Kept plain so the engine can be tested without the plugin runtime. */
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

/** One dropped charm. Its bonus only applies while the hero's class matches. */
export type Charm = {
  id: string
  name: string
  className: ClassName
  rarity: Rarity
  power: number
  xp: number
  tie: boolean
  /** Extra chance per omen reel, 0 to 0.25. Only applies on a class match. */
  luck: number
  /** The table chance of this rarity at the moment it dropped, 0 to 1. */
  dropChance: number
}

export type Hero = {
  className: ClassName
  power: number
  level: number
  xp: number
  threshold: number
  wins: number
  losses: number
  charm: Charm | null
}

/** The whole game. The old collection save is not read or migrated. */
export type GuildSave = {
  schemaVersion: 1
  hero: Hero
  /** A charm waiting for equip/discard, persisted so a restart cannot lose it. */
  pendingCharm: Charm | null
  /** The work lean from the turn that filled the bar, for the class choice. */
  pendingLean: ClassName | null
  /** Battles since the last charm, for the gentle pity roll. */
  pity: number
  createdAt: number
  updatedAt: number
}

export type Rival = {
  className: ClassName
  power: number
  elite: boolean
}

export type Battle = {
  won: boolean
  heroClass: ClassName
  rival: Rival
  heroPower: number
  rivalPower: number
  xp: number
  line: string
  /** Three omen reels. A hit adds +1 power; three hits add +2 more. */
  reels: [boolean, boolean, boolean]
  reelBonus: number
  hitChance: number
  /** A class-rule moment for the band: TRIPLE ×2, REROLL, or WILD. */
  note: string | null
}

export type TurnResult = {
  save: GuildSave
  battle: Battle
  drop: Charm | null
}
