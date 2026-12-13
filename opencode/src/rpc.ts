import { Rpc } from '@opencode/plugin/rpc'

import type { Affinity, Rarity, Stage, Tab } from '../../plugins/vibe-pets/hooks/pets/types'

const empty = { type: 'object', properties: {}, additionalProperties: false } as const
const object = { type: 'object', additionalProperties: true } as const

export const VibePetsRpc = Rpc.define({
  id: 'vibe-pets',
  methods: {
    getState: { input: empty, output: object },
    focus: {
      input: {
        type: 'object',
        properties: { speciesID: { type: 'string' } },
        required: ['speciesID'],
        additionalProperties: false,
      },
      output: empty,
    },
    rename: {
      input: {
        type: 'object',
        properties: { nickname: { type: 'string' } },
        required: ['nickname'],
        additionalProperties: false,
      },
      output: empty,
    },
    keepsake: {
      input: {
        type: 'object',
        properties: { speciesID: { type: 'string' } },
        required: ['speciesID'],
        additionalProperties: false,
      },
      output: empty,
    },
    visit: {
      input: {
        type: 'object',
        properties: { code: { type: 'string' } },
        required: ['code'],
        additionalProperties: false,
      },
      output: empty,
    },
    card: { input: empty, output: object },
  },
  events: {
    changed: { schema: empty },
    acted: {
      schema: {
        type: 'object',
        properties: {
          kind: { type: 'string' },
          label: { type: 'string' },
          points: { type: 'number' },
        },
        required: ['kind', 'label', 'points'],
        additionalProperties: false,
      },
    },
    hatched: {
      schema: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          isNew: { type: 'boolean' },
          label: { type: 'string' },
          name: { type: 'string' },
          rarity: { type: 'string' },
          stars: { type: 'number' },
          rank: { type: 'string' },
          level: { type: 'number' },
          isRankUp: { type: 'boolean' },
          isKeepsake: { type: 'boolean' },
          hasKeepsake: { type: 'boolean' },
          isEvolution: { type: 'boolean' },
          stage: { type: 'number' },
          completedType: { type: 'string' },
        },
        required: [
          'id',
          'isNew',
          'label',
          'name',
          'rarity',
          'stars',
          'rank',
          'level',
          'isRankUp',
          'isKeepsake',
          'hasKeepsake',
          'isEvolution',
          'stage',
        ],
        additionalProperties: false,
      },
    },
  },
})

export type GuideEntry = {
  id: string
  name: string
  glyph: string
  ascii: string
  rarity: Rarity
  affinity: string
  affinityID: Affinity
  flavor: string
  owned: boolean
  stars: number
  active: boolean
}

export type TypeView = {
  id: Affinity
  label: string
  found: number
  total: number
  complete: boolean
}

export type KeepsakeOptionView = {
  id: string
  rarity: Rarity
  affinity: string
  affinityID: Affinity
  stars: number
}

export type KeepsakeView = {
  chosen: string | null
  options: KeepsakeOptionView[]
}

export type VisitorView = {
  id: string
  title: string
  glyph: string
  rarity: Rarity
  affinity: string
  affinityID: Affinity
  flavor: string
  stars: number
  isPrismatic: boolean
  stage: Stage
  stageLabel: string
  project: string | null
  keeper: string | null
  hatches: number
}

export type FamiliarView = {
  id: string
  name: string
  title: string
  glyph: string
  rarity: Rarity
  affinity: string
  affinityID: Affinity
  flavor: string
  stars: number
  isPrismatic: boolean
  stage: Stage
  stageLabel: string
}

export type VibePetsState = {
  familiar: FamiliarView | null
  progress: number
  hatchCost: number
  found: number
  total: number
  hatches: number
  goal: string | null
  keepsake: KeepsakeView | null
  visitor: VisitorView | null
  types: TypeView[]
  guide: GuideEntry[]
  log: { at: number; text: string }[]
  options: { keeperName: string; glyphs: 'emoji' | 'ascii' }
}

export type VibePetsCard = {
  card: string
  footer: string
  link: string | null
  code: string | null
}

export type PanelTab = Tab | 'card'
