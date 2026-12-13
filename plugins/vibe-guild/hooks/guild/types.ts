export type ClassName = 'Warrior' | 'Rogue' | 'Mage'
export type Rarity = 'common' | 'rare' | 'epic'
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
  rival: Rival
  heroPower: number
  rivalPower: number
  xp: number
  line: string
}

export type TurnResult = {
  save: GuildSave
  battle: Battle
  drop: Charm | null
}
