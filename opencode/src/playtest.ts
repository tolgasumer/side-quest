import { bossOf } from '../../plugins/side-quest/hooks/pets/boss'
import { applyTurn, evolvePet } from '../../plugins/side-quest/hooks/pets/engine'
import { LEVEL_POWER, START_POWER, START_THRESHOLD, THRESHOLD_STEP } from '../../plugins/side-quest/hooks/pets/pet'
import { defaultSave } from '../../plugins/side-quest/hooks/pets/save'
import type { Action, ActionKind, Charm, PetSave, Strike } from '../../plugins/side-quest/hooks/pets/types'

export type PlaytestTurnId = 'small' | 'test' | 'commit' | 'mixed'
export type PlaytestProfileId = 'fresh' | 'mid' | 'elder' | 'champion' | 'cycle2'
export type PlaytestScenarioGroup = 'Fight' | 'Progress' | 'State'

export type PlaytestTurn = {
  id: PlaytestTurnId
  label: string
  hint: string
  kinds: readonly ActionKind[]
}

export type PlaytestProfile = {
  id: PlaytestProfileId
  label: string
  hint: string
}

export type PlaytestScenario = {
  id: string
  label: string
  hint: string
  group: PlaytestScenarioGroup
  fixture: (at: number) => PetSave
  action?: { preset: PlaytestTurnId; seed: string }
}

export type PlaytestInfo = {
  turns: { id: PlaytestTurnId; label: string; hint: string }[]
  profiles: PlaytestProfile[]
  scenarios: { id: string; label: string; hint: string; group: PlaytestScenarioGroup; seed?: string }[]
}

export type PlaytestScenarioResult = {
  save: PetSave
  strike: Strike | null
}

export const PLAYTEST_TURNS: readonly PlaytestTurn[] = [
  { id: 'small', label: 'Small turn', hint: 'Edit only · 1 XP', kinds: ['edit'] },
  { id: 'test', label: 'Test turn', hint: 'Passing test · 2 XP', kinds: ['test-green'] },
  { id: 'commit', label: 'Commit turn', hint: 'Commit · 3 XP', kinds: ['commit'] },
  {
    id: 'mixed',
    label: 'Mixed turn',
    hint: 'Edit + failed test + passing test + commit · capped at 6 XP',
    kinds: ['edit', 'test-red', 'test-green', 'commit'],
  },
]

export const PLAYTEST_PROFILES: readonly PlaytestProfile[] = [
  { id: 'fresh', label: 'Fresh pet', hint: 'New pet with the welcome card.' },
  { id: 'mid', label: 'Mid game', hint: 'Mochi at Lv.8 with a rare charm and a boss at depth 8.' },
  { id: 'elder', label: 'Evolve ready', hint: 'Mochi at Lv.15 Elder, ready to Evolve.' },
  { id: 'champion', label: 'Champion boss', hint: 'A strong Lv.15 pet facing The Bone King.' },
  { id: 'cycle2', label: 'Cycle 2 boss', hint: 'Mochi at Lv.10 facing the Frosted boss of cycle 2.' },
]

const AT = 1_700_000_000_000

function powerAtLevel(level: number): number {
  let power = START_POWER

  for (let current = 2; current <= level; current += 1) {
    power += LEVEL_POWER
    if (current === 5 || current === 10 || current === 15) power += 1
  }

  return power
}

function thresholdAtLevel(level: number): number {
  return START_THRESHOLD + (level - 1) * THRESHOLD_STEP
}

function fixtureCharm(overrides: Partial<Charm>): Charm {
  return {
    id: 'playtest-charm',
    name: 'Playtest Charm',
    style: 'heavy',
    ability: 'jingle',
    secondAbility: null,
    boon: null,
    rarity: 'rare',
    tier: 1,
    power: 2,
    xp: 0,
    luck: 0,
    dropChance: 0.22,
    ...overrides,
  }
}

function petAt(
  level: number,
  options: {
    name?: string
    xp?: number
    streak?: number
    bestStreak?: number
    wins?: number
    charm?: Charm | null
    pendingCharm?: Charm | null
    bossDepth?: number
    bossHp?: number
    evolutions?: number
    evolvedPower?: number
    keepsakes?: number
  } = {},
): PetSave {
  const save = defaultSave(AT)
  save.pet.name = options.name ?? 'Mochi'
  save.pet.level = level
  save.pet.xp = options.xp ?? 0
  save.pet.threshold = thresholdAtLevel(level)
  save.pet.power = powerAtLevel(level)
  save.pet.evolutions = options.evolutions ?? 0
  save.pet.evolvedPower = options.evolvedPower ?? 0
  save.pet.keepsakes = options.keepsakes ?? 0
  save.charm = options.charm ?? null
  save.pendingCharm = options.pendingCharm ?? null
  save.boss = bossOf(options.bossDepth ?? 8)

  if (options.bossHp !== undefined) {
    save.boss.maxHp = options.bossHp
    save.boss.hp = options.bossHp
  }

  const wins = options.wins ?? 10
  save.record.wins = wins
  save.record.streak = options.streak ?? 0
  save.record.bestStreak = options.bestStreak ?? options.streak ?? 0

  return save
}

function midSave(at: number): PetSave {
  const save = petAt(8, {
    xp: 4,
    streak: 2,
    bestStreak: 4,
    wins: 12,
    charm: fixtureCharm({ name: 'Strong Copper Bell of the Fox', ability: 'jingle' }),
    bossDepth: 8,
  })
  save.createdAt = at
  save.updatedAt = at

  return save
}

function elderSave(at: number): PetSave {
  const save = petAt(15, {
    wins: 20,
    streak: 3,
    bestStreak: 3,
    charm: fixtureCharm({
      name: 'Sharp Silver Badge of Wisdom',
      style: 'precise',
      ability: 'mark',
      secondAbility: 'snack',
      rarity: 'epic',
      power: 4,
      xp: 1,
    }),
    bossDepth: 12,
  })
  save.createdAt = at
  save.updatedAt = at

  return save
}

function championSave(at: number): PetSave {
  const save = petAt(15, {
    wins: 30,
    streak: 4,
    bestStreak: 6,
    evolutions: 2,
    evolvedPower: 120,
    keepsakes: 20,
    charm: fixtureCharm({
      name: 'Mighty Iron Bell of the Star',
      ability: 'jingle',
      secondAbility: 'wild',
      boon: 'giant',
      rarity: 'mythic',
      power: 4,
      luck: 0.15,
      dropChance: 0.001,
    }),
    bossDepth: 20,
  })
  save.createdAt = at
  save.updatedAt = at

  return save
}

function cycle2Save(at: number): PetSave {
  const save = petAt(10, {
    wins: 25,
    streak: 3,
    bestStreak: 5,
    charm: fixtureCharm({
      name: 'Bright Amber Toy of Grit',
      style: 'wild',
      ability: 'fetch',
      secondAbility: 'lucky',
      rarity: 'epic',
      power: 5,
    }),
    bossDepth: 21,
  })
  save.record.champions = 1
  save.createdAt = at
  save.updatedAt = at

  return save
}

function waitingCharm(): Charm {
  return fixtureCharm({
    name: 'Bright Feather',
    style: 'wild',
    ability: 'mark',
    secondAbility: 'snack',
    rarity: 'epic',
    power: 5,
    xp: 1,
    luck: 0.05,
    dropChance: 0.02,
  })
}

function withChanges(base: PetSave, at: number, changes: Partial<PetSave>): PetSave {
  const save = { ...base, ...changes }
  save.createdAt = at
  save.updatedAt = at

  return save
}

export function buildPlaytestProfile(id: string, at: number): PetSave | null {
  if (id === 'fresh') return defaultSave(at)
  if (id === 'mid') return midSave(at)
  if (id === 'elder') return elderSave(at)
  if (id === 'champion') return championSave(at)
  if (id === 'cycle2') return cycle2Save(at)

  return null
}

export function actionsForPreset(id: string, at: number): Action[] | null {
  const preset = PLAYTEST_TURNS.find(turn => turn.id === id)

  if (preset === undefined) return null

  return preset.kinds.map((kind, index) => ({
    kind,
    tool: kind === 'edit' || kind === 'delete' ? 'Edit' : 'Bash',
    lines: 0,
    at: at + index,
    seed: `playtest:${kind}:${index}`,
  }))
}

function midDepth4(at: number): PetSave {
  const save = midSave(at)
  save.boss = bossOf(4)

  return save
}

const scenarios: readonly PlaytestScenario[] = [
  {
    id: 'warmup',
    label: 'Warm-up',
    hint: 'First fight always wins with a rare or better charm.',
    group: 'Fight',
    fixture: at => defaultSave(at),
    action: { preset: 'small', seed: 'playtest:warmup:0' },
  },
  {
    id: 'normal-win',
    label: 'Normal win',
    hint: 'Win a boss fight and reveal the charm.',
    group: 'Fight',
    fixture: midDepth4,
    action: { preset: 'small', seed: 'playtest:normal-win:0' },
  },
  {
    id: 'near-miss',
    label: 'Near miss',
    hint: 'First two reels hit, then a pause before the last reel.',
    group: 'Fight',
    fixture: midSave,
    action: { preset: 'small', seed: 'playtest:near-miss:12' },
  },
  {
    id: 'free-spin',
    label: 'Free spin',
    hint: "Guard miss does not count toward escape.",
    group: 'Fight',
    fixture: at =>
      petAt(8, {
        xp: 4,
        streak: 2,
        bestStreak: 4,
        charm: fixtureCharm({ name: 'Sturdy Iron Collar of Grit', ability: 'guard', rarity: 'rare', luck: 0.05 }),
        bossDepth: 8,
      }),
    action: { preset: 'small', seed: 'playtest:free-spin:5' },
  },
  {
    id: 'jackpot-4x',
    label: '4x jackpot',
    hint: 'Jingle triple on the final spin.',
    group: 'Fight',
    fixture: at =>
      petAt(4, {
        wins: 5,
        charm: fixtureCharm({ name: 'Strong Copper Bell of the Fox', ability: 'jingle', rarity: 'rare', power: 2 }),
        bossDepth: 4,
        bossHp: 130,
      }),
    action: { preset: 'small', seed: 'playtest:jackpot-4x:38' },
  },
  {
    id: 'jackpot-5x',
    label: '5x jackpot',
    hint: 'Jingle + Giant triple on the final spin.',
    group: 'Fight',
    fixture: at =>
      petAt(4, {
        wins: 5,
        charm: fixtureCharm({
          name: 'Mighty Iron Bell of the Star',
          ability: 'jingle',
          secondAbility: 'wild',
          boon: 'giant',
          rarity: 'mythic',
          power: 2,
          luck: 0.15,
          dropChance: 0.001,
        }),
        bossDepth: 4,
        bossHp: 150,
      }),
    action: { preset: 'small', seed: 'playtest:jackpot-5x:4' },
  },
  {
    id: 'escape-close',
    label: 'Close escape',
    hint: 'Escape with one hit left (SO CLOSE).',
    group: 'Fight',
    fixture: at => petAt(4, { wins: 5, bossDepth: 1 }),
    action: { preset: 'small', seed: 'playtest:escape-close:39' },
  },
  {
    id: 'mythic',
    label: 'Mythic drop',
    hint: 'Champion drops a mythic charm.',
    group: 'Fight',
    fixture: championSave,
    action: { preset: 'mixed', seed: 'playtest:mythic:10' },
  },
  {
    id: 'champion',
    label: 'Champion down',
    hint: 'Beat The Bone King and start Cycle 2.',
    group: 'Fight',
    fixture: championSave,
    action: { preset: 'mixed', seed: 'playtest:champion:0' },
  },
  {
    id: 'level-up',
    label: 'Level up',
    hint: 'Level up inside the same form.',
    group: 'Progress',
    fixture: at => petAt(6, { xp: 8, bossDepth: 4 }),
    action: { preset: 'small', seed: 'playtest:levelup:0' },
  },
  {
    id: 'new-form',
    label: 'New form',
    hint: 'Level up to Adult (NEW FORM).',
    group: 'Progress',
    fixture: at => petAt(9, { xp: 11, bossDepth: 4 }),
    action: { preset: 'small', seed: 'playtest:new-form:0' },
  },
  {
    id: 'evolve',
    label: 'Evolve star',
    hint: 'Evolve and show the rising star.',
    group: 'Progress',
    fixture: elderSave,
  },
  ...[3, 5, 10].map(streak => ({
    id: `streak-${streak}`,
    label: `Streak ${streak}`,
    hint: `Win for a ${streak}-win streak.`,
    group: 'Progress' as const,
    fixture: (at: number) =>
      petAt(8, {
        xp: 4,
        wins: 20,
        streak: streak - 1,
        bestStreak: streak - 1,
        charm: fixtureCharm({ name: 'Strong Copper Bell of the Fox', ability: 'jingle' }),
        bossDepth: 4,
        bossHp: 30,
      }),
    action: { preset: 'small' as const, seed: `playtest:streak-${streak}:0` },
  })),
  {
    id: 'waiting',
    label: 'Waiting charm',
    hint: 'A charm waits for Equip, Fuse or Redraw.',
    group: 'State',
    fixture: at => withChanges(midSave(at), at, { pendingCharm: waitingCharm() }),
  },
  {
    id: 'queued',
    label: 'Queued turns',
    hint: 'A charm waits with two turns banked.',
    group: 'State',
    fixture: at => {
      const save = withChanges(midSave(at), at, { pendingCharm: waitingCharm() })
      const first = actionsForPreset('small', at - 4000) ?? []
      const second = actionsForPreset('mixed', at - 3000) ?? []
      save.queuedTurns = [
        { actions: first, seed: 'playtest:queued:1', at: at - 4000 },
        { actions: second, seed: 'playtest:queued:2', at: at - 3000 },
      ]

      return save
    },
  },
]

export const PLAYTEST_SCENARIOS: readonly PlaytestScenario[] = scenarios

export function playtestInfo(): PlaytestInfo {
  return {
    turns: PLAYTEST_TURNS.map(turn => ({ id: turn.id, label: turn.label, hint: turn.hint })),
    profiles: PLAYTEST_PROFILES.map(profile => ({ ...profile })),
    scenarios: PLAYTEST_SCENARIOS.map(scenario => ({
      id: scenario.id,
      label: scenario.label,
      hint: scenario.hint,
      group: scenario.group,
      ...(scenario.action === undefined ? {} : { seed: scenario.action.seed }),
    })),
  }
}

export function runPlaytestScenario(id: string, at: number): PlaytestScenarioResult | null {
  const scenario = PLAYTEST_SCENARIOS.find(entry => entry.id === id)

  if (scenario === undefined) return null

  const fixture = scenario.fixture(at)

  if (scenario.id === 'evolve') {
    return { save: evolvePet(fixture, at), strike: null }
  }

  if (scenario.action === undefined) {
    return { save: fixture, strike: null }
  }

  const actions = actionsForPreset(scenario.action.preset, at)
  const outcome = actions === null ? null : applyTurn(fixture, actions, scenario.action.seed, at)

  if (outcome === null) return null

  return { save: outcome.save, strike: outcome.strike }
}
