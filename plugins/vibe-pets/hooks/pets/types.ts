export type Rarity = 'common' | 'uncommon' | 'rare' | 'anomaly'
export type Affinity = 'pulse' | 'moss' | 'prism' | 'static'
export type Body = 'blob' | 'quad' | 'bird' | 'serpent' | 'shard' | 'moth'
export type Stage = 1 | 2 | 3
export type Tab = 'familiar' | 'guide' | 'log'

/** One original pet in the field guide. */
export type Species = {
  id: string
  name: string
  rarity: Rarity
  affinity: Affinity
  body: Body
  glyph: string
  ascii: string
  flavor: string
  /** The line a two-star pet shows instead of the base flavor. */
  grownFlavor?: string
  /** The line a three-star pet shows instead of the base flavor. */
  radiantFlavor?: string
}

/** A species the keeper has met. Stars count duplicate hatches, up to three. */
export type Owned = {
  speciesId: string
  stars: number
  genomeSeed: string
  /** A player-chosen name; the species name stays the fallback. */
  nickname?: string
  /** When the nickname was last set or cleared, so a merge can keep the newer choice. */
  nicknameAt?: number
  firstFoundAt: number
  lastFoundAt: number
}

export type LogEntry = { at: number; text: string }

/** A rank-up reward: three hinted eggs, one of which can guide the next hatch. */
export type Keepsake = {
  at: number
  speciesIds: string[]
  chosen: string | null
}

export type Stats = {
  edits: number
  linesDeleted: number
  testsGreen: number
  testsRed: number
  commits: number
  actions: number
  points: number
  hatches: number
  duplicates: number
}

export type Save = {
  schemaVersion: number
  activeSpeciesId: string | null
  /** Points toward the next egg, 0..HATCH_COST-1. */
  progress: number
  hatches: number
  roster: Owned[]
  /** A rank-up keepsake, waiting for a choice or for its guided hatch. */
  keepsake?: Keepsake | null
  stats: Stats
  log: LogEntry[]
  createdAt: number
  updatedAt: number
}

export type ActionKind = 'edit' | 'delete' | 'test-green' | 'test-red' | 'commit' | 'bash'

export type Action = {
  kind: ActionKind
  tool: string
  lines: number
  at: number
  seed: string
}

export type Hatch = {
  species: Species
  /** The name to show: the nickname when one is set, else the species name. */
  name: string
  isNew: boolean
  stars: number
  isAnomaly: boolean
  isPrismatic: boolean
  /** The pet's current stage: 1 base, 2 grown, 3 radiant. */
  stage: Stage
  /** True when this duplicate advanced the pet to a new stage. */
  isEvolution: boolean
  /** True when the rank-up keepsake guided this hatch. */
  isKeepsake: boolean
  /** The type collection this hatch completed, if any. */
  completedType: Affinity | null
  label: string
}

export type Outcome = {
  save: Save
  notes: string[]
  hatches: Hatch[]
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
