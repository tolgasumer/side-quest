import { Rpc } from '@opencode/plugin/rpc'

import type { CharmAbilityId, CharmBoonId, CharmStyle, FightMedal, Moment, PetRecord, PetSpecies } from '../../plugins/side-quest/hooks/pets/types'
import type { PetStage } from '../../plugins/side-quest/hooks/pets/pet'

const empty = { type: 'object', properties: {}, additionalProperties: false } as const
const object = { type: 'object', additionalProperties: true } as const

export const SideQuestRpc = Rpc.define({
  id: 'side-quest',
  methods: {
    getState: { input: empty, output: object },
    equip: { input: empty, output: empty },
    fuse: { input: empty, output: empty },
    redraw: { input: empty, output: empty },
    evolve: { input: empty, output: empty },
    duel: {
      input: {
        type: 'object',
        properties: { code: { type: 'string' } },
        additionalProperties: false,
      },
      output: object,
    },
    pet: {
      input: {
        type: 'object',
        properties: { species: { type: 'string' } },
        required: ['species'],
        additionalProperties: false,
      },
      output: empty,
    },
    name: {
      input: {
        type: 'object',
        properties: { name: { type: 'string' } },
        required: ['name'],
        additionalProperties: false,
      },
      output: empty,
    },
    card: { input: empty, output: object },
  },
  events: {
    changed: { schema: empty },
  },
})

export const SideQuestPlaytestRpc = Rpc.define({
  id: 'side-quest-playtest',
  methods: {
    info: { input: empty, output: object },
    turn: {
      input: {
        type: 'object',
        properties: { preset: { type: 'string' } },
        required: ['preset'],
        additionalProperties: false,
      },
      output: empty,
    },
    scenario: {
      input: {
        type: 'object',
        properties: { id: { type: 'string' } },
        required: ['id'],
        additionalProperties: false,
      },
      output: empty,
    },
    reset: {
      input: {
        type: 'object',
        properties: { profile: { type: 'string' } },
        additionalProperties: false,
      },
      output: empty,
    },
  },
  events: {},
})

export type CharmView = {
  name: string
  style: CharmStyle
  ability: CharmAbilityId
  secondAbility: CharmAbilityId | null
  boon: CharmBoonId | null
  rarity: string
  tier: number
  power: number
  xp: number
  luck: number
  dropChance: number
  effect: string
  /** Permanent power gained if this charm is fused. */
  fuse: number
  /** True once this waiting charm has used its one redraw. */
  redrawn: boolean
}

export type StrikeRoundView = {
  damage: number
  reels: boolean[]
  note: string | null
  hp: number
}

export type StrikeView = {
  damage: number
  reels: boolean[]
  style: CharmStyle | null
  note: string | null
  xp: number
  leveled: boolean
  evolved: boolean
  form: PetStage | null
  killed: boolean
  escaped: boolean
  bossName: string
  /** Boss number of the fight, for its portrait and sprite. */
  bossDepth: number
  bossStartHp: number
  bossMaxHp: number
  /** Counted spins allowed in this fight. */
  spinLimit: number
  rolls: number
  rounds: StrikeRoundView[]
  medals: FightMedal[]
  warmUp: boolean
  moment: Moment | null
}

export type PetView = {
  species: PetSpecies
  name: string
  stage: PetStage
  glyph: string
  level: number
  power: number
  xp: number
  threshold: number
  evolutions: number
  evolvedPower: number
  keepsakes: number
  canEvolve: boolean
  canChangeSpecies: boolean
  record: PetRecord
}

export type BossTraitView = {
  id: string
  name: string
  rule: string
  spins: number
}

export type BossView = {
  name: string
  depth: number
  cycle: number
  champion: boolean
  hp: number
  maxHp: number
  elite: boolean
  hits: number
  limit: number
  retry: boolean
  trait: BossTraitView
  intro: string
}

export type SpinPreviewView = {
  now: number
  equip: number
  fuse: number
}

export type WinPreviewView = {
  now: number
  equip: number
  fuse: number
}

export type PetState = {
  pet: PetView
  boss: BossView
  greeting: string | null
  charm: CharmView | null
  drop: CharmView | null
  /** Average damage per spin with the equipped charm. */
  avgSpin: number
  /** Average-spin compare for a waiting drop, or null when none waits. */
  spinPreview: SpinPreviewView | null
  /** Chance to beat the current boss with the equipped charm, 0 to 1. */
  winChance: number
  /** Win-chance compare vs the current boss for a waiting drop, or null. */
  winPreview: WinPreviewView | null
  queuedTurns: number
  mood: string | null
  lastStrike: StrikeView | null
  /** Bumps only when a new fight lands, so the GUI restarts the slot reels once. */
  strikeSerial: number
  /** True when the server is using the isolated playtest save. */
  playtest: boolean
  options: { keeperName: string; glyphs: 'emoji' | 'ascii' }
}

export type PetCard = {
  card: string
  footer: string
  link: string | null
  code: string | null
}

export type DuelReply = {
  ok: boolean
  text: string
  summary: string
  code: string | null
  link: string | null
}
