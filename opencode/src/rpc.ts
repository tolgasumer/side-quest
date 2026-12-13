import { Rpc } from '@opencode/plugin/rpc'

import type { CharmStyle, PetSpecies } from '../../plugins/vibe-guild/hooks/guild/types'

const empty = { type: 'object', properties: {}, additionalProperties: false } as const
const object = { type: 'object', additionalProperties: true } as const

export const VibeGuildRpc = Rpc.define({
  id: 'vibe-guild',
  methods: {
    getState: { input: empty, output: object },
    equip: { input: empty, output: empty },
    discard: { input: empty, output: empty },
    pet: {
      input: {
        type: 'object',
        properties: { species: { type: 'string' } },
        required: ['species'],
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

export type CharmView = {
  name: string
  style: CharmStyle
  rarity: string
  power: number
  xp: number
  luck: number
  dropChance: number
  effect: string
}

export type StrikeView = {
  damage: number
  reels: boolean[]
  style: CharmStyle | null
  note: string | null
  xp: number
  leveled: boolean
  killed: boolean
  bossName: string
}

export type PetView = {
  species: PetSpecies
  stage: string
  glyph: string
  level: number
  power: number
  xp: number
  threshold: number
}

export type BossView = {
  name: string
  depth: number
  hp: number
  maxHp: number
  elite: boolean
}

export type GuildState = {
  pet: PetView
  boss: BossView
  charm: CharmView | null
  drop: CharmView | null
  lastStrike: StrikeView | null
  options: { keeperName: string; glyphs: 'emoji' | 'ascii' }
}

export type GuildCard = {
  card: string
  footer: string
  link: string | null
  code: string | null
}
