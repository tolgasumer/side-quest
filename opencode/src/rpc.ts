import { Rpc } from '@opencode/plugin/rpc'

import type { ClassName } from '../../plugins/vibe-guild/hooks/guild/types'

const empty = { type: 'object', properties: {}, additionalProperties: false } as const
const object = { type: 'object', additionalProperties: true } as const

export const VibeGuildRpc = Rpc.define({
  id: 'vibe-guild',
  methods: {
    getState: { input: empty, output: object },
    choose: {
      input: {
        type: 'object',
        properties: { className: { type: 'string' } },
        required: ['className'],
        additionalProperties: false,
      },
      output: empty,
    },
    equip: { input: empty, output: empty },
    discard: { input: empty, output: empty },
    card: { input: empty, output: object },
  },
  events: {
    changed: { schema: empty },
  },
})

export type CharmView = {
  name: string
  className: string
  rarity: string
  power: number
  xp: number
  tie: boolean
  luck: number
  dropChance: number
  effect: string
}

export type BattleView = {
  won: boolean
  heroClass: ClassName
  line: string
  xp: number
  rivalClass: string
  rivalPower: number
  elite: boolean
  reels: boolean[]
  reelBonus: number
  hitChance: number
  note: string | null
}

export type HeroView = {
  className: string
  power: number
  level: number
  xp: number
  threshold: number
  wins: number
  losses: number
  reelRule: string
}

export type GuildState = {
  hero: HeroView
  charm: CharmView | null
  drop: CharmView | null
  lastBattle: BattleView | null
  levelReady: boolean
  options: { keeperName: string; glyphs: 'emoji' | 'ascii' }
}

export type GuildCard = {
  card: string
  footer: string
  link: string | null
  code: string | null
}
