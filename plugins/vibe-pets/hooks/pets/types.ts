import type { PetStage } from './pet'

export type PetSpecies = 'cat' | 'fox' | 'owl'
/** The cosmetic hit symbol. It changes the hit mark, not the odds. */
export type CharmStyle = 'heavy' | 'precise' | 'wild'
export type CharmAbilityId = 'guard' | 'jingle' | 'fetch' | 'snack' | 'tease' | 'mark' | 'lucky' | 'wild'
export type CharmBoonId = 'fury' | 'giant' | 'bounty'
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

/** One dropped charm. The style only changes the hit icon; the rest are stats and rules. */
export type Charm = {
  id: string
  name: string
  style: CharmStyle
  ability: CharmAbilityId
  /** Epic and mythic charms carry a second ability. */
  secondAbility: CharmAbilityId | null
  /** Mythic charms carry one boon. */
  boon: CharmBoonId | null
  rarity: Rarity
  /** Boss cycle; higher cycles scale stats and fuse value. */
  tier: number
  power: number
  xp: number
  /** Extra chance per roll, 0 to 0.25. */
  luck: number
  /** The table chance of this rarity at the moment it dropped, 0 to 1. */
  dropChance: number
  /** A waiting charm that has already used its one redraw. */
  redrawn?: boolean
}

export type Pet = {
  species: PetSpecies
  /** The owner's name for the pet; empty means the species label. */
  name: string
  level: number
  xp: number
  threshold: number
  /** Power earned on the current level track. Evolve banks it and starts a fresh track. */
  power: number
  /** Completed Evolve resets. Each one adds a permanent star. */
  evolutions: number
  /** Permanent power banked from earlier level tracks. */
  evolvedPower: number
  /** Permanent power absorbed from fused charms. */
  keepsakes: number
}

export type Boss = {
  name: string
  depth: number
  /** Every 20th boss is the cycle champion. */
  champion: boolean
  hp: number
  maxHp: number
  elite: boolean
  /** Counted spins used against this boss; it escapes at the limit. */
  hits: number
  /** True on the first turn after an escape; the same boss is a rematch. */
  retry: boolean
}

export type FightMedal = 'clutch' | 'flawless' | 'one-spin' | 'triple-threat' | 'overkill'

/** The pet's running record, kept for streaks and the share card. */
export type PetRecord = {
  wins: number
  escapes: number
  streak: number
  bestStreak: number
  champions: number
  mythics: number
}

/**
 * The banner a whole fight earns: the boss went down or it escaped. Extra cues
 * such as a new form or a triple share the fight line instead of replacing it.
 */
export type Moment =
  | {
      kind: 'boss-down'
      boss: string
      nextBoss: string
      elite: boolean
      champion: boolean
      /** The cycle of the boss that just fell; the next cycle starts at cycle + 1. */
      cycle: number
      depth: number
      mythic: string | null
    }
  | { kind: 'escape'; boss: string; hpLeft: number }

/** One work turn saved while a charm waits for a choice. */
export type QueuedTurn = {
  actions: Action[]
  seed: string
  at: number
}

/** The whole game. The old collection save is not read or migrated. */
export type PetSave = {
  schemaVersion: 2
  pet: Pet
  charm: Charm | null
  /** A charm waiting for equip, fuse or redraw, persisted so a restart cannot lose it. */
  pendingCharm: Charm | null
  /** Work done while a charm is waiting, one turn at a time, oldest first. */
  queuedTurns: QueuedTurn[]
  boss: Boss
  record: PetRecord
  createdAt: number
  updatedAt: number
}

/** One three-reel roll inside a work turn's fight. */
export type StrikeRound = {
  damage: number
  reels: [boolean, boolean, boolean]
  note: string | null
  /** Boss HP left after this roll. */
  hp: number
}

/** One work turn: a whole boss fight played out in full, win or escape. */
export type Strike = {
  /** Total damage across every roll in the fight. */
  damage: number
  /** Reels of the final roll, for compact one-line views. */
  reels: [boolean, boolean, boolean]
  style: CharmStyle | null
  /** Notes from the whole fight, deduped so repeated charm rules stay short. */
  note: string | null
  xp: number
  leveled: boolean
  evolved: boolean
  /** The new form reached this turn, when evolved is true. */
  form: PetStage | null
  killed: boolean
  escaped: boolean
  drop: Charm | null
  bossName: string
  /** Boss HP when the fight started and its full health bar. */
  bossStartHp: number
  bossMaxHp: number
  /** Counted spins allowed in this fight, for the per-spin escape clock. */
  spinLimit?: number
  rolls: number
  rounds: StrikeRound[]
  /** Cosmetic fight medals earned by the winning spin pattern. */
  medals: FightMedal[]
  /** True for a brand-new pet's first fight; it cannot escape. */
  warmUp: boolean
  moment: Moment | null
}

export type TurnResult = {
  save: PetSave
  strike: Strike
  drop: Charm | null
}
