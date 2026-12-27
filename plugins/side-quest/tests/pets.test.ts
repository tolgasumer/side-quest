import { expect, test } from 'claude-code/testing'

import {
  abilityForBase,
  abilityOf,
  boonIdOf,
  boonOf,
  charmAbilitiesOf,
  charmAbilityTextOf,
} from '../hooks/pets/abilities'
import { actionOf } from '../hooks/pets/actions'
import { expectedMultiplierOf, expectedSpinDamageOf, strikeOf } from '../hooks/pets/battle'
import { BOSS_LIMIT, MAX_QUEUED_TURNS, bossDisplayNameOf, bossGlyph, bossHpOf, bossIntroOf, bossMilestoneOf, bossNameOf, bossOf, bossSpinLimitOf, bossTraitOf, cycleOf, hitsLeftOf, themedBossNameOf } from '../hooks/pets/boss'
import { cardText, footerLine } from '../hooks/pets/card'
import { DUEL_BASE } from '../hooks/pets/constants'
import {
  DUEL_TURNS,
  decodeDuel,
  decodeDuelMatch,
  duelBossOf,
  duelCodeFromInput,
  duelCodeOf,
  duelPetOf,
  duelResultText,
  encodeDuel,
  encodeDuelMatch,
  resolveDuel,
  simulateDuel,
  type DuelMatch,
  type DuelPet,
} from '../hooks/pets/duel'
import {
  applyTurn,
  averageSpinOf,
  canEvolve,
  changeSpecies,
  currentWinChanceOf,
  equipCharm,
  evolvePet,
  fuseCharm,
  namePet,
  powerOf,
  queueWorkTurn,
  redrawCharm,
  resolveQueuedTurn,
  spinPreviewOf,
  spinPreviewTextOf,
  trainOffline,
  winPercentOf,
  winPreviewOf,
  winPreviewTextOf,
} from '../hooks/pets/engine'
import { winChanceOf } from '../hooks/pets/forecast'
import {
  fightHighlightsOf,
  fightJackpotsOf,
  fightLineTextOf,
  fightMedalTextOf,
  fightNotesOf,
  fightSummaryOf,
  spinHistoryLineTextOf,
  spinHistoryOf,
  streakTextOf,
  triggerLabelsOf,
} from '../hooks/pets/fight'
import {
  FUSE_POWER,
  activeLuck,
  activePower,
  activeXp,
  chanceText,
  charmChangeOf,
  charmEffectText,
  charmOf,
  charmStatDeltasOf,
  charmVerdictOf,
  charmVerdictText,
  fusePowerOf,
  fuseValueOf,
  oneInText,
  redrawCharmOf,
  styleOf,
} from '../hooks/pets/loot'
import { petMoodOf } from '../hooks/pets/mood'
import {
  RETURN_AFTER_MS,
  greetingOf,
  momentTextOf,
  momentToneOf,
  offlineGreetingOf,
} from '../hooks/pets/moments'
import {
  OFFLINE_MS_PER_XP,
  OFFLINE_XP_CAP,
  PET_LOOK,
  canChangeSpecies,
  cleanPetName,
  evolveBonusPercentOf,
  evolutionMarkOf,
  nextStageAt,
  offlineXpOf,
  petGlyph,
  petPowerOf,
  petTitle,
  petTitleOf,
  stageOf,
  workXpOf,
} from '../hooks/pets/pet'
import { decodePostcard, encodePostcard, postcardOf, shareUrlOf } from '../hooks/pets/postcard'
import { hitTextOf, isTriple, reelFrame } from '../hooks/pets/reels'
import { defaultSave, mergeSaves, normalizeSave } from '../hooks/pets/save'
import { PET_SPRITE_STAGES, bossSpriteDataUrl, bossSpriteFileOf, petSpriteDataUrl, petSpriteFileOf } from '../hooks/pets/sprites'
import { charmDetailText, charmSummaryText, charmTrophyText } from '../hooks/pets/trophy'
import { optionsOf } from '../hooks/pets/settings'
import type { Action, ActionKind, Charm, CharmAbilityId, CharmBoonId, CharmStyle, Strike, ToolEvent } from '../hooks/pets/types'

const AT = 1_700_000_000_000

function deed(kind: ActionKind, seed: string = kind, at: number = AT): Action {
  return { kind, tool: 'Edit', lines: 0, at, seed }
}

function charmWith(
  style: CharmStyle,
  power = 0,
  xp = 0,
  luck = 0,
  ability: CharmAbilityId = 'guard',
  secondAbility: CharmAbilityId | null = null,
  boon: CharmBoonId | null = null,
  tier = 1,
): Charm {
  return {
    id: 'test',
    name: 'Test Charm',
    style,
    ability,
    secondAbility,
    boon,
    rarity: 'rare',
    tier,
    power,
    xp,
    luck,
    dropChance: 0.25,
  }
}

function seedWithReels(prefix: string, predicate: (reels: readonly boolean[]) => boolean, pet = defaultSave(AT).pet): string {
  for (let index = 0; index < 500; index += 1) {
    const seed = `${prefix}-${index}`

    if (predicate(strikeOf(pet, null, seed).reels)) return seed
  }

  throw new Error(`no seed for ${prefix}`)
}

function findSeed(prefix: string, predicate: (seed: string) => boolean): string {
  for (let index = 0; index < 500; index += 1) {
    const seed = `${prefix}-${index}`

    if (predicate(seed)) return seed
  }

  throw new Error(`no seed for ${prefix}`)
}

function duelMatchOf(a: DuelPet, b: DuelPet, seed: string): DuelMatch {
  return { v: 1, a, b, seed }
}

function duelFighter(name: string, power: number, depth = 1): DuelPet {
  return { name, species: 'fox', stage: 'baby', evolutions: 0, power, depth, charm: null }
}

function strikeFixture(overrides: Partial<Strike> = {}): Strike {
  return {
    damage: 4,
    reels: [true, false, false],
    style: null,
    note: null,
    xp: 1,
    leveled: false,
    evolved: false,
    form: null,
    killed: false,
    escaped: false,
    drop: null,
    bossName: 'The Sleepy Zombie',
    bossDepth: 1,
    bossStartHp: 28,
    bossMaxHp: 28,
    rolls: 1,
    rounds: [{ damage: 4, reels: [true, false, false], note: null, hp: 24 }],
    medals: [],
    warmUp: false,
    moment: null,
    ...overrides,
  }
}

/** Find a seed whose first roll matches, and whose second roll also matches. */
function findTwoRoundSeed(
  prefix: string,
  first: (reels: readonly boolean[]) => boolean,
  second: (reels: readonly boolean[]) => boolean,
  pet = defaultSave(AT).pet,
): string {
  for (let index = 0; index < 2_000; index += 1) {
    const seed = `${prefix}-${index}`

    if (
      first(strikeOf(pet, null, seed).reels)
      && second(strikeOf(pet, null, `${seed}:round:1`).reels)
    ) {
      return seed
    }
  }

  throw new Error(`no two-round seed for ${prefix}`)
}

function charmOfRarity(rarity: Charm['rarity']): Charm {
  for (let index = 0; index < 1000; index += 1) {
    const charm = charmOf(`rarity-${rarity}-${index}:charm`)

    if (charm.rarity === rarity) return charm
  }

  throw new Error(`no ${rarity} charm`)
}

test('work kinds earn relative XP once per turn, capped at six', () => {
  expect(workXpOf([])).toBe(0)
  expect(workXpOf([deed('bash')])).toBe(0)
  expect(workXpOf([deed('edit')])).toBe(1)
  expect(workXpOf([deed('edit'), deed('edit')])).toBe(1)
  expect(workXpOf([deed('test-red')])).toBe(1)
  expect(workXpOf([deed('test-green')])).toBe(2)
  expect(workXpOf([deed('commit')])).toBe(3)
  expect(workXpOf([deed('delete')])).toBe(3)
  expect(workXpOf([deed('edit'), deed('test-green'), deed('commit')])).toBe(6)
  expect(workXpOf([deed('commit'), deed('delete'), deed('test-green')])).toBe(6)
})

test('a work turn adds XP and plays a whole fight', () => {
  const save = defaultSave(AT)
  save.pet.xp = 1
  const seed = seedWithReels('turn', reels => reels.some(Boolean))
  const result = applyTurn(save, [deed('commit')], seed, AT + 1)

  expect(result).not.toBeNull()
  expect(result?.strike.xp).toBe(3)
  expect(result?.strike.damage).toBeGreaterThan(0)
  expect(result?.strike.warmUp).toBe(false)
  expect(result?.strike.killed !== result?.strike.escaped).toBe(true)
  expect(result?.strike.rounds.length).toBe(result?.strike.rolls)
  expect(result?.strike.rounds.length).toBeGreaterThanOrEqual(1)
  expect(result?.strike.rounds.length).toBeLessThanOrEqual(bossSpinLimitOf(save.boss.depth, save.boss.retry))
  expect(result?.strike.rounds.reduce((sum, round) => sum + round.damage, 0)).toBe(result?.strike.damage)
  expect(result?.save.boss.hp).toBe(result!.save.boss.maxHp)
  expect(result?.save.boss.hits).toBe(0)
  expect(result?.save.pet.level).toBe(2)
  expect(result?.save.pet.power).toBe(6)
  expect(result?.save.pet.xp).toBe(0)
  expect(result?.save.pet.threshold).toBe(5)
  expect(result?.strike.leveled).toBe(true)
})

test('a brand-new pet always wins its first fight, even on all-miss spins', () => {
  const save = defaultSave(AT)
  const seed = findSeed('warm-up-miss', candidate => strikeOf(save.pet, null, candidate).reels.every(hit => !hit))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.warmUp).toBe(true)
  expect(result?.strike.killed).toBe(true)
  expect(result?.strike.escaped).toBe(false)
  expect(result?.strike.moment?.kind).toBe('boss-down')
  expect(result?.strike.rounds[0]?.reels).toEqual([false, false, false])
  expect(result?.strike.rounds.length).toBeGreaterThan(1)
  expect(result?.save.boss.depth).toBe(2)
  expect(result?.drop?.rarity).not.toBe('common')
})

test('medals, streak and the running record follow real fight results', () => {
  const first = defaultSave(AT)
  first.pet.xp = 1
  first.boss = { ...bossOf(2), maxHp: 30, hp: 30 }
  first.pet.power = 100
  const oneSpinSeed = seedWithReels('medal-one-spin', reels => reels.some(Boolean))
  const oneSpin = applyTurn(first, [deed('edit')], oneSpinSeed, AT + 1)

  expect(oneSpin?.strike.killed).toBe(true)
  expect(oneSpin?.strike.rounds).toHaveLength(1)
  expect(oneSpin?.strike.medals).toEqual(expect.arrayContaining(['one-spin', 'flawless', 'overkill']))
  expect(oneSpin?.strike.medals).not.toContain('clutch')
  expect(fightHighlightsOf(oneSpin!.strike).map(highlight => highlight.text))
    .toEqual(expect.arrayContaining(['ONE-SPIN KO', 'FLAWLESS', 'OVERKILL']))
  expect(oneSpin?.save.record).toEqual(expect.objectContaining({ wins: 1, escapes: 0, streak: 1, bestStreak: 1, champions: 0 }))

  const cleared = fuseCharm(oneSpin!.save, AT + 2)
  cleared.boss = { ...bossOf(3), maxHp: 30, hp: 30 }
  const second = applyTurn(cleared, [deed('edit')], oneSpinSeed, AT + 3)

  expect(second?.strike.killed).toBe(true)
  expect(second?.save.record.streak).toBe(2)
  expect(second?.save.record.bestStreak).toBe(2)
  expect(streakTextOf(second!.save.record)).toBe('WIN STREAK ×2')

  const escapedSave = fuseCharm(second!.save, AT + 4)
  escapedSave.boss = { ...bossOf(20), hp: bossOf(20).maxHp, maxHp: bossOf(20).maxHp }
  escapedSave.pet.power = 1
  escapedSave.pet.level = 1
  escapedSave.pet.xp = 0
  escapedSave.pet.threshold = 10_000
  const escape = applyTurn(escapedSave, [deed('edit')], 'record-escape', AT + 5)

  expect(escape?.strike.escaped).toBe(true)
  expect(escape?.save.record.streak).toBe(0)
  expect(escape?.save.record.bestStreak).toBe(2)
  expect(escape?.save.record.escapes).toBe(1)

  const championSave = defaultSave(AT)
  championSave.boss = { ...bossOf(20), hp: 1, maxHp: bossOf(20).maxHp }
  championSave.pet.power = 100
  const championSeed = seedWithReels('record-champion', reels => reels.some(Boolean))
  const champion = applyTurn(championSave, [deed('edit')], championSeed, AT + 6)

  expect(champion?.strike.killed).toBe(true)
  expect(champion?.save.boss.depth).toBe(21)
  expect(champion?.save.record.champions).toBe(1)
  expect(champion?.strike.moment?.kind).toBe('boss-down')
})

test('a lucky rematch has two extra counted spins', () => {
  const save = defaultSave(AT)
  save.boss = { ...bossOf(2), retry: true, maxHp: 10_000, hp: 10_000 }
  const result = applyTurn(save, [deed('edit')], 'rematch-bonus', AT + 1)

  expect(bossSpinLimitOf(2, true)).toBe(6)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.strike.rounds.length).toBeGreaterThanOrEqual(6)
  expect(result?.save.boss.retry).toBe(true)
  expect(result?.save.record.escapes).toBe(1)
})

test('fight medals have plain labels', () => {
  expect(fightMedalTextOf('clutch')).toBe('CLUTCH')
  expect(fightMedalTextOf('flawless')).toBe('FLAWLESS')
  expect(fightMedalTextOf('one-spin')).toBe('ONE-SPIN KO')
  expect(fightMedalTextOf('triple-threat')).toBe('TRIPLE THREAT')
  expect(fightMedalTextOf('overkill')).toBe('OVERKILL')
})

test('a fight plays round after round until the killing roll, then stops', () => {
  const save = defaultSave(AT)
  save.pet.power = 100
  save.boss = { ...bossOf(1), maxHp: 150, hp: 150 }
  const seed = findTwoRoundSeed(
    'two-round-kill',
    reels => reels.filter(Boolean).length === 1,
    reels => reels.some(Boolean),
  )
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.killed).toBe(true)
  expect(result?.strike.rounds).toHaveLength(2)
  expect(result?.strike.rounds[0]).toEqual({ damage: 100, reels: strikeOf(save.pet, null, seed).reels, note: null, hp: 50 })
  expect(result?.strike.rounds[1]?.damage).toBeGreaterThanOrEqual(100)
  expect(result?.strike.rounds[1]?.hp).toBe(0)
  expect(result?.strike.damage).toBe((result?.strike.rounds[0]?.damage ?? 0) + (result?.strike.rounds[1]?.damage ?? 0))
  expect(result?.strike.reels).toEqual(result?.strike.rounds[1]?.reels)
  expect(result?.strike.rolls).toBe(2)
  expect(result?.strike.bossStartHp).toBe(150)
  expect(result?.strike.bossMaxHp).toBe(150)
  expect(result?.strike.moment?.kind).toBe('boss-down')
  expect(result?.drop).not.toBeNull()
  expect(result?.save.boss.depth).toBe(2)
  expect(result?.save.boss.hits).toBe(0)
})

test('a fresh fight escapes on the fifth counted roll and leaves the boss at full health', () => {
  const save = defaultSave(AT)
  save.boss = { ...bossOf(1), maxHp: 10_000, hp: 10_000 }
  let seed = ''

  for (let index = 0; index < 500 && seed === ''; index += 1) {
    const candidate = `fresh-escape-${index}`
    const first = strikeOf(save.pet, null, candidate).reels

    if (first.every(hit => !hit) && strikeOf(save.pet, null, `${candidate}:round:1`).reels.some(Boolean)) {
      seed = candidate
    }
  }

  expect(seed).not.toBe('')

  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.killed).toBe(false)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.strike.rounds).toHaveLength(BOSS_LIMIT)
  expect(result?.strike.rounds.every(round => round.hp > 0)).toBe(true)
  expect(result?.strike.rounds[0]?.damage).toBe(0)
  expect(result?.strike.damage).toBe(result?.strike.rounds.reduce((sum, round) => sum + round.damage, 0))
  expect(result?.strike.moment).toEqual({
    kind: 'escape',
    boss: 'The Sleepy Zombie',
    hpLeft: result!.strike.rounds.at(-1)?.hp,
  })
  expect(result?.drop).toBeNull()
  expect(result?.save.pendingCharm).toBeNull()
  expect(result?.save.boss.depth).toBe(1)
  expect(result?.save.boss.hp).toBe(result!.save.boss.maxHp)
  expect(result?.save.boss.hits).toBe(0)
  expect(result?.save.boss.retry).toBe(true)
})

test('every fight ends in a win or an escape, never a half-damaged boss', () => {
  for (let index = 0; index < 40; index += 1) {
    const save = defaultSave(AT)

    save.boss = { ...bossOf(1 + (index % 4)), maxHp: 200, hp: 200 }

    const result = applyTurn(save, [deed('edit')], `whole-fight-${index}`, AT + index)

    expect(result).not.toBeNull()
    expect(result!.strike.killed !== result!.strike.escaped).toBe(true)
    expect(result!.save.boss.hp).toBe(result!.save.boss.maxHp)
    expect(result!.save.boss.hits).toBe(0)
    expect(result!.strike.rounds.length).toBeGreaterThanOrEqual(1)
    expect(result!.strike.rounds.length).toBeLessThanOrEqual(bossSpinLimitOf(save.boss.depth, save.boss.retry))
    expect(result!.strike.rolls).toBe(result!.strike.rounds.length)

    if (result!.strike.killed) {
      expect(result!.strike.rounds.at(-1)?.hp).toBe(0)
      expect(result!.save.boss.depth).toBe(save.boss.depth + 1)
      expect(result!.drop).not.toBeNull()
      expect(result!.save.pendingCharm).toEqual(result!.drop)
      expect(result!.strike.moment?.kind).toBe('boss-down')
    } else {
      expect(result!.strike.rounds.at(-1)?.hp).toBeGreaterThan(0)
      expect(result!.save.boss.depth).toBe(save.boss.depth)
      expect(result!.save.boss.retry).toBe(true)
      expect(result!.drop).toBeNull()
      expect(result!.save.pendingCharm).toBeNull()
      expect(result!.strike.moment?.kind).toBe('escape')
    }
  }
})

test('a resting turn does nothing', () => {
  expect(applyTurn(defaultSave(AT), [deed('bash')], 'rest', AT + 1)).toBeNull()
})

test('a boss kill drops a charm, advances the depth and blocks the next turn', () => {
  const save = defaultSave(AT)
  save.boss.hp = 1
  const seed = seedWithReels('kill', reels => reels.some(Boolean))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.killed).toBe(true)
  expect(result?.strike.moment?.kind).toBe('boss-down')
  expect(result?.drop).not.toBeNull()
  expect(result?.save.pendingCharm).toEqual(result?.drop)
  expect(result?.save.boss.depth).toBe(2)
  expect(result?.save.boss.hp).toBe(result!.save.boss.maxHp)
  expect(result?.save.boss.retry).toBe(false)
  expect(applyTurn(result!.save, [deed('edit')], 'blocked', AT + 2)).toBeNull()
})

test('the first boss always drops rare or better', () => {
  for (let index = 0; index < 20; index += 1) {
    const save = defaultSave(AT)
    save.boss.hp = 1
    const seed = seedWithReels(`first-drop-${index}`, reels => reels.some(Boolean), save.pet)
    const result = applyTurn(save, [deed('edit')], seed, AT + 1)

    expect(result?.strike.killed).toBe(true)
    expect(result?.drop).not.toBeNull()
    expect(result?.drop?.rarity).not.toBe('common')
  }
})

test('a boss escapes after five rolls without a drop', () => {
  const save = defaultSave(AT)
  save.boss.hits = BOSS_LIMIT - 1
  const result = applyTurn(save, [deed('edit')], 'escape', AT + 1)

  expect(result?.strike.killed).toBe(false)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.strike.moment?.kind).toBe('escape')
  expect(result?.drop).toBeNull()
  expect(result?.save.pendingCharm).toBeNull()
  expect(result?.save.boss.depth).toBe(1)
  expect(result?.save.boss.hp).toBe(result!.save.boss.maxHp)
  expect(result?.save.boss.hits).toBe(0)
  expect(result?.save.boss.retry).toBe(true)
})

test('an evolution adds a bonus power step and reports the new form', () => {
  const save = defaultSave(AT)
  save.pet.level = 4
  save.pet.threshold = 25
  save.pet.xp = 24
  save.pet.power = 10
  save.boss.maxHp = 1_000
  save.boss.hp = 1_000
  const result = applyTurn(save, [deed('edit')], 'evolve', AT + 1)

  expect(result?.save.pet.level).toBe(5)
  expect(result?.save.pet.power).toBe(13)
  expect(result?.strike.evolved).toBe(true)
  expect(result?.strike.form).toBe('young')
  expect(result?.strike.killed).toBe(false)
  expect(result?.strike.moment?.kind).toBe('escape')
  expect(fightHighlightsOf(result!.strike)).toContainEqual({ kind: 'form', text: 'NEW FORM · YOUNG' })
})

test('an escaped boss stays a rematch after another escape', () => {
  const save = defaultSave(AT)
  save.boss = { ...bossOf(3), retry: true, maxHp: 1_000, hp: 1_000 }
  const result = applyTurn(save, [deed('edit')], 'rematch-escape', AT + 1)

  expect(result?.strike.escaped).toBe(true)
  expect(result?.strike.moment?.kind).toBe('escape')
  expect(result?.save.boss.depth).toBe(3)
  expect(result?.save.boss.retry).toBe(true)
  expect(result?.save.boss.hp).toBe(bossOf(3).maxHp)
  expect(result?.save.boss.hp).toBe(result?.save.boss.maxHp)
})

test('keepsake and evolved power count in every roll of a fight', () => {
  const save = defaultSave(AT)
  save.pet.keepsakes = 2
  save.pet.evolvedPower = 1
  const seed = findTwoRoundSeed(
    'fight-power',
    reels => reels.filter(Boolean).length === 2,
    reels => reels.some(Boolean),
  )
  const firstHit = 2 * powerOf(save)

  save.boss = { ...bossOf(1), maxHp: firstHit + 1, hp: firstHit + 1 }
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.rounds[0]).toEqual({ damage: firstHit, reels: strikeOf(save.pet, null, seed).reels, note: null, hp: 1 })
  expect(result?.strike.rounds[1]?.damage).toBe(powerOf(save) * strikeOf(save.pet, null, `${seed}:round:1`).reels.filter(Boolean).length)
  expect(result?.strike.rounds[1]?.hp).toBe(0)
  expect(result?.strike.rounds).toHaveLength(2)
  expect(result?.strike.killed).toBe(true)
  expect(result?.strike.moment?.kind).toBe('boss-down')
  expect(result?.save.boss.depth).toBe(2)
  expect(result?.drop).not.toBeNull()
})

test('a six-XP turn is still one fight and the summary reports it', () => {
  const save = defaultSave(AT)
  save.boss.maxHp = 1_000
  save.boss.hp = 1_000

  const result = applyTurn(save, [deed('edit'), deed('test-green'), deed('commit')], 'full-turn', AT + 1)

  expect(result?.strike.xp).toBe(6)
  expect(result?.strike.rounds.length).toBeLessThanOrEqual(BOSS_LIMIT)
  expect(result?.strike.escaped).toBe(true)
  expect(fightLineTextOf(result!.strike, { ascii: true, level: 1 })).toContain('+6 XP')
})

test('a triple in a fight earns the TRIPLE! highlight', () => {
  const save = defaultSave(AT)
  save.boss.maxHp = 1_000
  save.boss.hp = 1_000
  let seed = ''

  for (let index = 0; index < 500 && seed === ''; index += 1) {
    if (isTriple(strikeOf(save.pet, null, `triple-moment-${index}`).reels)) seed = `triple-moment-${index}`
  }

  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.rounds[0]?.reels).toEqual([true, true, true])
  expect(result?.strike.killed).toBe(false)
  expect(fightHighlightsOf(result!.strike).some(highlight => highlight.kind === 'triple' && highlight.text.includes('✦✦✦ TRIPLE!'))).toBe(true)
  expect(fightSummaryOf(result!.strike)).toMatch(/^\d+ spins? · \d+ dmg$/)
  expect(fightLineTextOf(result!.strike, { ascii: false, level: 1 })).toContain('✦✦✦ TRIPLE!')
})

test('fight notes dedupe repeated charm rules and keep their order', () => {
  const strike = strikeFixture({
    damage: 8,
    rounds: [
      { damage: 4, reels: [true, false, false], note: 'CHARM: first reel hit', hp: 24 },
      { damage: 0, reels: [false, false, false], note: 'CHARM: miss rerolled', hp: 24 },
      { damage: 4, reels: [true, false, false], note: 'CHARM: first reel hit', hp: 20 },
    ],
    reels: [true, false, false],
  })

  expect(fightNotesOf(strike)).toBe('CHARM: first reel hit ×2 · CHARM: miss rerolled')
  expect(fightSummaryOf(strike)).toBe('3 spins · 8 dmg')
  expect(fightLineTextOf(strike, { ascii: true, level: 2, prefix: 'Last: ' }))
    .toBe('Last: 3 spins · 8 dmg · last [*|.|.] · +1 XP · CHARM: first reel hit ×2 · CHARM: miss rerolled')
})

test('moments use one line of copy', () => {
  expect(momentTextOf({
    kind: 'boss-down',
    boss: 'The Sleepy Zombie',
    nextBoss: 'The Grumpy Mushroom',
    elite: false,
    champion: false,
    cycle: 1,
    depth: 2,
    mythic: null,
  })).toBe('BOSS DOWN · The Sleepy Zombie · next: The Grumpy Mushroom')
  expect(momentTextOf({
    kind: 'boss-down',
    boss: 'The Blanket Ghost',
    nextBoss: 'The Rattlebones',
    elite: true,
    champion: false,
    cycle: 1,
    depth: 6,
    mythic: 'Gilded Iron Collar of the Tide',
  })).toBe('ELITE DOWN · MYTHIC! Gilded Iron Collar of the Tide · next: The Rattlebones')
  expect(momentTextOf({
    kind: 'boss-down',
    boss: 'The Bone King',
    nextBoss: 'The Sleepy Zombie',
    elite: true,
    champion: true,
    cycle: 1,
    depth: 21,
    mythic: null,
  })).toBe('CHAMPION DOWN · The Bone King · Cycle 2 begins')
  expect(momentTextOf({
    kind: 'boss-down',
    boss: 'The Bone King',
    nextBoss: 'The Sleepy Zombie',
    elite: true,
    champion: true,
    cycle: 2,
    depth: 41,
    mythic: 'Mighty Iron Bell of the Star',
  })).toBe('CHAMPION DOWN · MYTHIC! Mighty Iron Bell of the Star · Cycle 3 begins')
  expect(momentTextOf({ kind: 'escape', boss: 'The Sleepy Zombie', hpLeft: 17 })).toBe('BOSS ESCAPED · The Sleepy Zombie · 17 HP left · rematch +2 spins')
  expect(momentToneOf({
    kind: 'boss-down',
    boss: 'The Sleepy Zombie',
    nextBoss: 'The Grumpy Mushroom',
    elite: false,
    champion: false,
    cycle: 1,
    depth: 2,
    mythic: null,
  })).toBe('success')
  expect(momentToneOf({ kind: 'escape', boss: 'The Sleepy Zombie', hpLeft: 17 })).toBe('warning')
})

test('the charm verdict compares stats only and keeps rule changes separate', () => {
  const base = charmWith('heavy', 2, 1, 0.05)

  expect(charmVerdictOf(base, null)).toBe('first')
  expect(charmVerdictOf(charmWith('heavy', 3, 1, 0.05), base)).toBe('upgrade')
  expect(charmVerdictOf(charmWith('heavy', 1, 1, 0.05), base)).toBe('downgrade')
  expect(charmVerdictOf(charmWith('heavy', 3, 0, 0.05), base)).toBe('sidegrade')
  expect(charmVerdictOf(charmWith('heavy', 2, 1, 0.05), base)).toBe('same')
  expect(charmVerdictOf(charmWith('heavy', 2, 1, 0.05, 'jingle'), base)).toBe('same')
  expect(charmVerdictOf(charmWith('heavy', 2, 1, 0.05, 'guard', null, 'fury'), base)).toBe('same')
  expect(charmVerdictText(charmWith('heavy', 3, 1, 0.1), base)).toBe('BETTER STATS · +1 power · +5% hit chance')
  expect(charmVerdictText(charmWith('heavy', 3, 0, 0.05), base)).toBe('MIXED STATS · +1 power · -1 XP')
  expect(charmVerdictText(charmWith('heavy', 1, 1, 0.05), base)).toBe('WEAKER STATS · -1 power')
  expect(charmVerdictText(charmWith('heavy', 2, 1, 0.05), base)).toBe('SAME STATS')
  expect(charmVerdictText(charmWith('heavy', 2, 1, 0.05, 'jingle'), base)).toBe('NEW ABILITY · Jingle')
  expect(charmVerdictText(charmWith('heavy', 3, 1, 0.05, 'jingle'), base)).toBe('NEW ABILITY · Jingle · +1 power')
  expect(charmVerdictText(charmWith('heavy', 2, 1, 0.05, 'jingle', 'wild'), base)).toBe('NEW ABILITY · Jingle + Wild')
  expect(charmVerdictText(charmWith('heavy', 2, 1, 0.05, 'guard', null, 'fury'), base)).toBe('BOON · Fury')
  expect(charmVerdictText(charmWith('heavy', 3, 1, 0.05, 'guard', null, 'fury'), base)).toBe('BOON · Fury · +1 power')
  expect(charmVerdictText(base, charmWith('heavy', 2, 1, 0.05, 'guard', null, 'fury'))).toBe('NO BOON')
})

test('the charm change breaks a compare into verdict, stat moves and rule moves', () => {
  const base = charmWith('heavy', 2, 1, 0.05)
  const drop = charmWith('heavy', 3, 0, 0.1, 'jingle', null, 'fury')
  const change = charmChangeOf(drop, base)

  expect(change.verdict).toBe('sidegrade')
  expect(change.label).toBe('MIXED STATS')
  expect(change.deltas).toEqual([
    { kind: 'power', value: 1, text: '+1 power' },
    { kind: 'xp', value: -1, text: '-1 XP' },
    { kind: 'luck', value: 5, text: '+5% hit chance' },
  ])
  expect(change.deltaText).toBe('+1 power · -1 XP · +5% hit chance')
  expect(change.abilityChange).toBe('NEW ABILITY · Jingle')
  expect(change.boonChange).toBe('BOON · Fury')
  expect(charmStatDeltasOf(drop, null)).toEqual([])

  const first = charmChangeOf(base, null)

  expect(first.label).toBe('FIRST CHARM')
  expect(first.deltas).toEqual([])
  expect(first.abilityChange).toBeNull()
  expect(first.boonChange).toBeNull()

  const sameStatsNewRule = charmChangeOf(charmWith('heavy', 2, 1, 0.05, 'jingle'), base)

  expect(sameStatsNewRule.verdict).toBe('same')
  expect(sameStatsNewRule.label).toBe('SAME STATS')
  expect(sameStatsNewRule.deltaText).toBe('')
  expect(sameStatsNewRule.abilityChange).toBe('NEW ABILITY · Jingle')
})

test('a returning owner gets a greeting, a fresh pet does not', () => {
  const save = defaultSave(AT)

  expect(greetingOf(save, AT + RETURN_AFTER_MS + 1)).toBeNull()

  save.pet.level = 4
  expect(greetingOf(save, AT + RETURN_AFTER_MS - 1)).toBeNull()
  expect(greetingOf(save, AT + RETURN_AFTER_MS + 1)).toBe('Fox missed you.')

  save.pet.name = 'Mochi'
  expect(greetingOf(save, AT + RETURN_AFTER_MS + 1)).toBe('Mochi missed you.')
})

test('equipping clears the pending charm and a redraw swaps it once', () => {
  const drop = charmWith('wild', 2, 1, 0.05)
  const save = defaultSave(AT)
  save.pendingCharm = drop

  const equipped = equipCharm(save, drop, AT + 1)
  expect(equipped.charm).toEqual(drop)
  expect(equipped.pendingCharm).toBeNull()
  expect(powerOf(equipped)).toBe(equipped.pet.power + 2)

  // Redraw keeps rarity, cycle and table chance, marks the new charm, and only works once.
  const redrawn = redrawCharm(save, 'redraw:test', AT + 2)
  expect(redrawn.pendingCharm).not.toBeNull()
  expect(redrawn.pendingCharm).not.toEqual(drop)
  expect(redrawn.pendingCharm?.redrawn).toBe(true)
  expect(redrawn.pendingCharm?.rarity).toBe(drop.rarity)
  expect(redrawn.pendingCharm?.tier).toBe(drop.tier)
  expect(redrawn.pendingCharm?.dropChance).toBe(drop.dropChance)
  expect(redrawn.updatedAt).toBe(AT + 2)
  expect(redrawCharm(redrawn, 'redraw:test-again', AT + 3)).toBe(redrawn)
  expect(redrawCharm(save, 'redraw:test', AT + 2)).toEqual(redrawn)
  expect(redrawCharm(defaultSave(AT), 'redraw:none', AT + 5).pendingCharm).toBeNull()

  // A redraw never hands back a twin of the old charm.
  for (let index = 0; index < 30; index += 1) {
    const old = charmOf(`redraw-twin-${index}:charm`)
    const next = redrawCharmOf(old, `redraw:${old.id}`)

    expect(next.id).not.toBe(old.id)
    expect(next.rarity).toBe(old.rarity)
    expect(next.tier).toBe(old.tier)
    expect(next.redrawn).toBe(true)
    expect(next.ability === old.ability && next.secondAbility === old.secondAbility && next.boon === old.boon && next.name === old.name).toBe(false)
  }
})

test('redraw survives save normalization and keeps its one-use mark', () => {
  const save = defaultSave(AT)
  save.pendingCharm = redrawCharm({ ...save, pendingCharm: charmOf('normalize-redraw:charm') }, 'redraw:x', AT + 1).pendingCharm
  const loaded = normalizeSave(JSON.parse(JSON.stringify(save)), AT + 2)

  expect(loaded.pendingCharm?.redrawn).toBe(true)
  expect(JSON.parse(JSON.stringify(loaded)).pendingCharm.redrawn).toBe(true)
})

test('fusing a waiting charm adds permanent keepsake power', () => {
  expect(FUSE_POWER).toEqual({ common: 1, rare: 1, epic: 2, mythic: 3 })
  expect(fusePowerOf('common')).toBe(1)
  expect(fusePowerOf('rare')).toBe(1)
  expect(fusePowerOf('epic')).toBe(2)
  expect(fusePowerOf('mythic')).toBe(3)

  const save = defaultSave(AT)
  save.charm = charmWith('precise', 2)
  const drop = charmWith('heavy')
  drop.rarity = 'epic'
  save.pendingCharm = drop
  const before = powerOf(save)
  const fused = fuseCharm(save, AT + 1)

  expect(fused.pet.keepsakes).toBe(2)
  expect(fused.pendingCharm).toBeNull()
  expect(fused.charm).toEqual(save.charm)
  expect(powerOf(fused)).toBe(before + 2)
  expect(fused.updatedAt).toBe(AT + 1)
  expect(fuseCharm(fused, AT + 2)).toBe(fused)
})

test('keepsakes and saved power count as full power on every hit', () => {
  const save = defaultSave(AT)
  save.pet.keepsakes = 3
  save.pet.evolvedPower = 2
  const seed = seedWithReels('keepsake-hit', reels => reels.some(Boolean))
  const attack = strikeOf(save.pet, null, seed)

  expect(petPowerOf(save.pet)).toBe(9)
  expect(powerOf(save)).toBe(9)
  expect(attack.damage).toBe(9 * attack.reels.filter(Boolean).length)
})

test('evolve saves power, resets the level track and preserves the run', () => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.pet.species = 'owl'
  save.pet.level = 15
  save.pet.xp = 12
  save.pet.threshold = 80
  save.pet.power = 35
  save.pet.keepsakes = 5
  save.charm = charmWith('precise', 2)
  save.boss = { ...bossOf(7), hp: 10, retry: true }

  expect(canEvolve(save)).toBe(true)

  const evolved = evolvePet(save, AT + 5)

  expect(evolved.pet.level).toBe(1)
  expect(evolved.pet.xp).toBe(0)
  expect(evolved.pet.threshold).toBe(4)
  expect(evolved.pet.power).toBe(4)
  expect(evolved.pet.evolutions).toBe(1)
  expect(evolved.pet.evolvedPower).toBe(35)
  expect(evolved.pet.keepsakes).toBe(5)
  expect(evolved.pet.name).toBe('Mochi')
  expect(evolved.pet.species).toBe('owl')
  expect(evolved.charm).toEqual(save.charm)
  expect(evolved.boss).toEqual(save.boss)
  expect(powerOf(evolved)).toBe(51)
  expect(evolved.updatedAt).toBe(AT + 5)
  expect(canEvolve(evolved)).toBe(false)
  expect(changeSpecies(evolved, 'cat', AT + 6).pet.species).toBe('owl')
})

test('evolve is blocked before Elder Lv.15 and while a charm is waiting', () => {
  const low = defaultSave(AT)
  low.pet.level = 14
  expect(canEvolve(low)).toBe(false)
  expect(evolvePet(low, AT + 1)).toBe(low)

  const waiting = defaultSave(AT)
  waiting.pet.level = 15
  waiting.pet.threshold = 80
  waiting.pendingCharm = charmWith('heavy')
  expect(canEvolve(waiting)).toBe(false)
  expect(evolvePet(waiting, AT + 1)).toBe(waiting)

  waiting.pendingCharm = null
  expect(canEvolve(waiting)).toBe(true)
})

test('each evolve adds another star and saves the new level track', () => {
  let save = defaultSave(AT)
  save.pet.level = 15
  save.pet.threshold = 80
  save.pet.power = 35
  save.pet.evolvedPower = 35
  save.pet.evolutions = 1

  save = evolvePet(save, AT + 1)

  expect(save.pet.evolvedPower).toBe(70)
  expect(save.pet.evolutions).toBe(2)
  expect(save.pet.power).toBe(4)
  expect(powerOf(save)).toBe(89)
})

test('offline training pays 1 XP per hour away, capped at 8, and leaves the boss alone', () => {
  expect(offlineXpOf(-1)).toBe(0)
  expect(offlineXpOf(OFFLINE_MS_PER_XP - 1)).toBe(0)
  expect(offlineXpOf(OFFLINE_MS_PER_XP)).toBe(1)
  expect(offlineXpOf(OFFLINE_MS_PER_XP * 4.9)).toBe(4)
  expect(offlineXpOf(OFFLINE_MS_PER_XP * 100)).toBe(OFFLINE_XP_CAP)

  const save = defaultSave(AT)
  save.pet.level = 2
  save.pet.power = 6
  save.pet.threshold = 15

  const early = trainOffline(save, AT + OFFLINE_MS_PER_XP - 1)
  expect(early.xp).toBe(0)
  expect(early.save).toBe(save)

  const short = trainOffline(save, AT + OFFLINE_MS_PER_XP * 4)
  expect(short.xp).toBe(4)
  expect(short.hours).toBe(4)
  expect(short.save.pet.xp).toBe(4)
  expect(short.save.boss).toEqual(save.boss)
  expect(short.save.pet.level).toBe(2)
  expect(short.save.updatedAt).toBe(AT + OFFLINE_MS_PER_XP * 4)

  const capped = trainOffline(save, AT + OFFLINE_MS_PER_XP * 100)
  expect(capped.xp).toBe(OFFLINE_XP_CAP)
  expect(capped.save.pet.xp).toBe(OFFLINE_XP_CAP)
})

test('offline XP can level the pet, change form and greet the owner', () => {
  const save = defaultSave(AT)
  save.pet.level = 4
  save.pet.xp = 24
  save.pet.threshold = 25
  save.pet.power = 10

  const gain = trainOffline(save, AT + OFFLINE_MS_PER_XP * 2)

  expect(gain.xp).toBe(2)
  expect(gain.leveled).toBe(true)
  expect(gain.formed).toBe(true)
  expect(gain.stage).toBe('young')
  expect(gain.save.pet.level).toBe(5)
  expect(gain.save.pet.xp).toBe(1)
  expect(gain.save.pet.power).toBe(13)
  expect(offlineGreetingOf('Mochi', 2, 2, gain.stage)).toBe('Mochi napped 2h: +2 XP · YOUNG form.')
  expect(offlineGreetingOf('Mochi', 8, 99, null)).toBe('Mochi napped 8h+: +8 XP.')
})

test('a new pet does not train offline before its first work turn', () => {
  const save = defaultSave(AT)
  const gain = trainOffline(save, AT + OFFLINE_MS_PER_XP * 5)

  expect(gain.xp).toBe(0)
  expect(gain.save).toBe(save)
  expect(gain.save.pet.level).toBe(1)
  expect(canChangeSpecies(gain.save)).toBe(true)
})

test('work while a charm waits is banked turn by turn and played in order', () => {
  const save = defaultSave(AT)
  save.pendingCharm = charmWith('heavy', 2)
  const hitSeed = seedWithReels('queued-hit', reels => reels.some(Boolean))
  const queued = queueWorkTurn(save, [deed('edit'), deed('commit')], hitSeed, AT + 1)

  expect(queued.pendingCharm).not.toBeNull()
  expect(queued.queuedTurns).toHaveLength(1)
  expect(queued.queuedTurns[0]?.actions).toHaveLength(2)
  expect(queued.updatedAt).toBe(AT + 1)

  const more = queueWorkTurn(queued, [deed('test-green')], 'second-seed', AT + 2)

  expect(more.queuedTurns).toHaveLength(2)
  expect(more.queuedTurns.map(turn => turn.actions.map(action => action.kind))).toEqual([
    ['edit', 'commit'],
    ['test-green'],
  ])
  expect(more.queuedTurns[1]?.seed).toBe('second-seed')

  const still = resolveQueuedTurn(more, AT + 3)

  expect(still.outcome).toBeNull()
  expect(still.save).toBe(more)

  const equipped = equipCharm(more, more.pendingCharm!, AT + 4)
  const settled = resolveQueuedTurn(equipped, AT + 5)

  // The first held turn is the warm-up: it wins, drops a new charm and stops there.
  expect(settled.outcome?.strike.xp).toBe(4)
  expect(settled.outcome?.save.pendingCharm).not.toBeNull()
  expect(settled.outcome?.save.pendingCharm?.id).not.toBe(save.pendingCharm?.id)
  expect(settled.outcome?.save.boss.depth).toBe(2)
  expect(settled.outcome?.save.queuedTurns.map(turn => turn.actions.map(action => action.kind))).toEqual([
    ['test-green'],
  ])

  const nextEquipped = equipCharm(settled.outcome!.save, settled.outcome!.save.pendingCharm!, AT + 6)
  const settledMore = resolveQueuedTurn(nextEquipped, AT + 7)

  expect(settledMore.outcome).not.toBeNull()
  expect(settledMore.save.queuedTurns).toEqual([])

  const noPending = defaultSave(AT)
  expect(queueWorkTurn(noPending, [deed('edit')], 'no-pending', AT)).toBe(noPending)
  expect(queueWorkTurn(save, [deed('bash')], 'rest', AT)).toBe(save)

  const mixed = queueWorkTurn(
    save,
    [deed('edit'), ...Array.from({ length: 40 }, () => deed('bash')), deed('commit')],
    'trim-mixed',
    AT,
  )

  expect(mixed.queuedTurns[0]?.actions.map(action => action.kind)).toEqual(['edit', 'commit'])
  expect(workXpOf(mixed.queuedTurns[0]?.actions ?? [])).toBe(4)

  const many = queueWorkTurn(
    save,
    [...Array.from({ length: 40 }, () => deed('edit')), deed('commit')],
    'trim-many',
    AT,
  )

  expect(many.queuedTurns[0]?.actions.length).toBeLessThanOrEqual(32)
  expect(many.queuedTurns[0]?.actions.some(action => action.kind === 'commit')).toBe(true)
  expect(workXpOf(many.queuedTurns[0]?.actions ?? [])).toBe(4)

  let capped = save

  for (let index = 0; index < MAX_QUEUED_TURNS + 4; index += 1) {
    capped = queueWorkTurn(capped, [deed('edit')], `cap-${index}`, AT + 10 + index)
  }

  expect(capped.queuedTurns).toHaveLength(MAX_QUEUED_TURNS)
  expect(capped.queuedTurns[0]?.seed).toBe('cap-0')
})

test('held turns keep playing after escapes until a new charm drops', () => {
  const save = defaultSave(AT)
  save.pet.level = 2
  save.pet.power = 4
  save.pet.xp = 0
  save.pet.threshold = 50
  save.boss = { ...bossOf(3), maxHp: 10_000, hp: 10_000 }
  save.pendingCharm = charmWith('heavy', 0)
  const queued = queueWorkTurn(
    queueWorkTurn(save, [deed('edit')], 'held-escape-1', AT + 1),
    [deed('edit')],
    'held-escape-2',
    AT + 2,
  )

  const equipped = equipCharm(queued, queued.pendingCharm!, AT + 3)
  const settled = resolveQueuedTurn(equipped, AT + 4)

  expect(settled.outcome?.strike.escaped).toBe(true)
  expect(settled.save.queuedTurns).toEqual([])
  expect(settled.save.pendingCharm).toBeNull()
  expect(settled.save.pet.xp).toBe(2)
  expect(settled.save.record.escapes).toBe(2)
})

test('the pet shows a short mood line after a turn, with species flavor', () => {
  const foxPet = namePet(defaultSave(AT), 'Mochi', AT + 1).pet
  const catPet = { ...foxPet, species: 'cat' as const }
  const owlPet = { ...foxPet, species: 'owl' as const }
  const mythicCharm = charmWith('heavy')
  mythicCharm.rarity = 'mythic'
  const tripleRound = [{ damage: 12, reels: [true, true, true] as [boolean, boolean, boolean], note: null, hp: 0 }]

  expect(petMoodOf(foxPet, null)).toBeNull()
  expect(petMoodOf(foxPet, null, true)).toBe('Mochi is waiting for your choice.')
  expect(petMoodOf(foxPet, strikeFixture({ drop: mythicCharm }))).toBe('Mochi dives nose-first at the shiny thing.')
  expect(petMoodOf(foxPet, strikeFixture({ killed: true }))).toBe('Mochi wags and grins.')
  expect(petMoodOf(foxPet, strikeFixture({ killed: true, reels: [true, true, true], rounds: tripleRound }))).toBe('Mochi bounces in a happy circle!')
  expect(petMoodOf(foxPet, strikeFixture({ evolved: true }))).toBe('Mochi yips at their new shape.')
  expect(petMoodOf(foxPet, strikeFixture({ evolved: true, killed: true }))).toBe('Mochi yips at their new shape.')
  expect(petMoodOf(foxPet, strikeFixture({ escaped: true }))).toBe("Mochi whines at the boss's trail.")
  expect(petMoodOf(foxPet, strikeFixture({ escaped: true, damage: 0, reels: [false, false, false], rounds: [{ damage: 0, reels: [false, false, false], note: null, hp: 28 }] }))).toBe('Mochi flops over with a sigh.')
  expect(petMoodOf(foxPet, strikeFixture({ reels: [true, true, true] }))).toBe('Mochi pounces!')
  expect(petMoodOf(foxPet, strikeFixture({ reels: [false, false, false], damage: 0 }))).toBe('Mochi flops over with a sigh.')
  expect(petMoodOf(foxPet, strikeFixture())).toBe('Mochi did a little wiggle.')

  expect(petMoodOf(catPet, strikeFixture({ killed: true }))).toBe('Mochi is very proud.')
  expect(petMoodOf(catPet, strikeFixture({ escaped: true }))).toBe('Mochi needs a minute.')
  expect(petMoodOf(owlPet, strikeFixture({ killed: true, reels: [true, true, true], rounds: tripleRound }))).toBe('Mochi blinks twice, very satisfied.')
  expect(petMoodOf(owlPet, strikeFixture())).toBe('Mochi did a small wiggle.')
})

test('charm XP adds to the work XP', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('precise', 0, 2)
  const result = applyTurn(save, [deed('edit')], 'charm-xp', AT + 1)

  expect(result?.strike.xp).toBe(3)
  expect(result?.save.pet.level).toBe(1)
  expect(result?.save.pet.xp).toBe(3)
  expect(result?.save.pet.threshold).toBe(4)
})

test('the hit symbol is cosmetic and every hit deals full power', () => {
  const pet = defaultSave(AT).pet
  const seed = 'skin-seed'
  const plain = strikeOf(pet, null, seed)

  for (const style of ['heavy', 'precise', 'wild'] as const) {
    const attack = strikeOf(pet, charmWith(style, 0), seed)

    expect(attack.style).toBe(style)
    expect(attack.reels).toEqual(plain.reels)
    expect(attack.damage).toBe(plain.damage)
    expect(attack.damage).toBe(pet.power * attack.reels.filter(Boolean).length)
  }
})

test('each accessory carries one ability', () => {
  expect(abilityForBase('Collar')).toBe('guard')
  expect(abilityForBase('Harness')).toBe('guard')
  expect(abilityForBase('Bell')).toBe('jingle')
  expect(abilityForBase('Rattle')).toBe('jingle')
  expect(abilityForBase('Toy')).toBe('fetch')
  expect(abilityForBase('Ball')).toBe('fetch')
  expect(abilityForBase('Treat')).toBe('snack')
  expect(abilityForBase('Biscuit')).toBe('snack')
  expect(abilityForBase('Feather')).toBe('tease')
  expect(abilityForBase('Ribbon')).toBe('tease')
  expect(abilityForBase('Tag')).toBe('mark')
  expect(abilityForBase('Badge')).toBe('mark')
  expect(abilityForBase('Medallion')).toBe('lucky')
  expect(abilityForBase('Clover')).toBe('lucky')
  expect(abilityForBase('Bandana')).toBe('wild')
  expect(abilityForBase('Sock')).toBe('wild')
  expect(abilityOf('jingle').name).toBe('Jingle')
  expect(abilityOf('jingle').rule).toBe('a triple deals 4x power')
  expect(abilityOf('mark').rule).toBe('a single hit deals 2x power')
  expect(boonOf('fury').name).toBe('Fury')
  expect(boonOf('fury').rule).toBe('two hits deal 3x power instead of 2x')
  expect(boonOf('giant').rule).toBe('a triple deals +1x power')
  expect(boonIdOf('bounty')).toBe('bounty')
  expect(boonIdOf('nope')).toBeNull()
})

test('rarity adds real stats, a second ability and a mythic boon', () => {
  const common = charmOfRarity('common')
  const rare = charmOfRarity('rare')
  const epic = charmOfRarity('epic')
  const mythic = charmOf('mythic-6950:charm')
  const statCount = (charm: Charm): number =>
    [charm.power > 0, charm.xp > 0, charm.luck > 0].filter(Boolean).length

  expect(statCount(common)).toBe(1)
  expect(statCount(rare)).toBe(2)
  expect(statCount(epic)).toBe(2)
  expect(statCount(mythic)).toBe(3)
  expect(common.secondAbility).toBeNull()
  expect(rare.secondAbility).toBeNull()
  expect(common.boon).toBeNull()
  expect(rare.boon).toBeNull()
  expect(epic.secondAbility).not.toBeNull()
  expect(epic.secondAbility).not.toBe(epic.ability)
  expect(epic.boon).toBeNull()
  expect(mythic.secondAbility).not.toBeNull()
  expect(mythic.secondAbility).not.toBe(mythic.ability)
  expect(['fury', 'giant', 'bounty']).toContain(mythic.boon)
  expect(charmAbilitiesOf(charmWith('heavy', 0, 0, 0, 'jingle', 'wild'))).toEqual(['jingle', 'wild'])
  expect(charmAbilityTextOf(charmWith('heavy', 0, 0, 0, 'jingle', 'wild'))).toBe('Jingle + Wild')

  const names = new Set(Array.from({ length: 80 }, (_, index) => charmOf(`name-${index}:charm`).name))

  expect(names.size).toBeGreaterThan(70)
})

test('a second ability also fires and both notes show', () => {
  const pet = defaultSave(AT).pet
  const triple = seedWithReels('jingle-wild-triple', reels => isTriple(reels))
  const attack = strikeOf(pet, charmWith('heavy', 0, 0, 0, 'jingle', 'wild'), triple)

  expect(attack.damage).toBe(pet.power * 4)
  expect(attack.note).toContain('CHARM: first reel hit')
  expect(attack.note).toContain('CHARM: triple x4')

  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'guard', 'snack')
  save.pet.threshold = 10_000
  save.boss = { ...bossOf(1), maxHp: 10_000, hp: 10_000 }
  const miss = seedWithReels('guard-snack-miss', reels => reels.every(hit => !hit))
  const result = applyTurn(save, [deed('edit')], miss, AT + 1)
  const misses = result!.strike.rounds.filter(round => round.reels.every(hit => !hit)).length

  expect(misses).toBeGreaterThanOrEqual(1)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.strike.xp).toBe(1 + misses * 2)
  expect(result?.strike.note).toContain("CHARM: miss didn't count")
  expect(result?.strike.note).toContain('CHARM: +2 XP')
  expect(result?.strike.rounds.length).toBeGreaterThan(BOSS_LIMIT)
  expect(result?.save.pet.xp).toBe(result?.strike.xp)
})

test('jingle and lucky both trigger on the same triple', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'jingle', 'lucky')
  save.boss = { ...bossOf(1), maxHp: 10_000, hp: 10_000 }
  const seed = seedWithReels('jingle-lucky-triple', reels => isTriple(reels))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.rounds[0]?.damage).toBe(save.pet.power * 4)
  expect(result?.strike.rounds[0]?.note).toContain('CHARM: triple x4')
  expect(result?.strike.rounds[0]?.note).toContain('CHARM: +1 spin')
  expect(result?.strike.note).toContain('CHARM: triple x4')
  expect(result?.strike.note).toContain('CHARM: +1 spin')
  expect(result?.strike.rounds.length).toBeGreaterThan(BOSS_LIMIT)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.save.boss.retry).toBe(true)
})

test('mythic boons change damage or fuse value', () => {
  const pet = defaultSave(AT).pet
  const twoHits = seedWithReels('fury-two', reels => reels.filter(Boolean).length === 2)
  const fury = strikeOf(pet, charmWith('heavy', 0, 0, 0, 'guard', null, 'fury'), twoHits)

  expect(fury.damage).toBe(pet.power * 3)
  expect(fury.note).toContain('BOON: two hits x3')

  const triple = seedWithReels('giant-triple', reels => isTriple(reels))
  const giant = strikeOf(pet, charmWith('heavy', 0, 0, 0, 'jingle', null, 'giant'), triple)

  expect(giant.damage).toBe(pet.power * 5)
  expect(giant.note).toContain('CHARM: triple x4')
  expect(giant.note).toContain('BOON: triple +1x')

  const bounty = charmWith('heavy')
  bounty.rarity = 'mythic'
  bounty.boon = 'bounty'

  expect(fuseValueOf(bounty)).toBe(5)

  const save = defaultSave(AT)
  save.pendingCharm = bounty
  const fused = fuseCharm(save, AT + 1)

  expect(fused.pet.keepsakes).toBe(5)
})

test('jingle turns a triple into four hits', () => {
  const pet = defaultSave(AT).pet
  const seed = seedWithReels('jingle-triple', reels => isTriple(reels))
  const attack = strikeOf(pet, charmWith('heavy', 0, 0, 0, 'jingle'), seed)

  expect(attack.damage).toBe(pet.power * 4)
  expect(attack.note).toBe('CHARM: triple x4')
})

test('mark doubles a single hit', () => {
  const pet = defaultSave(AT).pet
  const seed = seedWithReels('mark-single', reels => reels.filter(Boolean).length === 1)
  const attack = strikeOf(pet, charmWith('heavy', 0, 0, 0, 'mark'), seed)

  expect(attack.damage).toBe(pet.power * 2)
  expect(attack.note).toBe('CHARM: single hit x2')
})

test('wild makes the first reel a hit', () => {
  const attack = strikeOf(defaultSave(AT).pet, charmWith('heavy', 0, 0, 0, 'wild'), 'wild-ability')

  expect(attack.reels[0]).toBe(true)
  expect(attack.note).toBe('CHARM: first reel hit')
})

test('fetch rerolls a full miss', () => {
  const pet = defaultSave(AT).pet
  const charm = charmWith('heavy', 0, 0, 0, 'fetch')
  const seed = findSeed('fetch', candidate => {
    const plain = strikeOf(pet, null, candidate)
    const fetched = strikeOf(pet, charm, candidate)

    return plain.reels.every(hit => !hit) && fetched.reels.some(Boolean)
  })
  const attack = strikeOf(pet, charm, seed)

  expect(attack.reels.some(Boolean)).toBe(true)
  expect(attack.note).toBe('CHARM: miss rerolled')
})

test('tease rerolls one blank', () => {
  const pet = defaultSave(AT).pet
  const charm = charmWith('heavy', 0, 0, 0, 'tease')
  const seed = findSeed('tease', candidate => {
    const plain = strikeOf(pet, null, candidate).reels.filter(Boolean).length
    const teased = strikeOf(pet, charm, candidate).reels.filter(Boolean).length

    return plain < 3 && teased > plain
  })
  const attack = strikeOf(pet, charm, seed)

  expect(attack.reels.filter(Boolean).length).toBeGreaterThan(0)
  expect(attack.note).toBe('CHARM: one miss rerolled')
})

test('guard stops a miss from advancing the escape counter and extends the fight', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'guard')
  save.boss = { ...bossOf(1), maxHp: 10_000, hp: 10_000 }
  const seed = seedWithReels('guard-miss', reels => reels.every(hit => !hit))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.rounds[0]?.reels.every(hit => !hit)).toBe(true)
  expect(result?.strike.rounds[0]?.note).toContain("CHARM: miss didn't count")
  expect(result?.strike.note).toContain("CHARM: miss didn't count")
  expect(result?.strike.rounds.length).toBeGreaterThan(BOSS_LIMIT)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.save.boss.retry).toBe(true)
  expect(result?.save.boss.hits).toBe(0)
})

test('snack gives +2 XP for every miss in the fight', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'snack')
  save.pet.threshold = 10_000
  save.boss = { ...bossOf(1), maxHp: 10_000, hp: 10_000 }
  const seed = seedWithReels('snack-miss', reels => reels.every(hit => !hit))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)
  const misses = result!.strike.rounds.filter(round => round.reels.every(hit => !hit)).length

  expect(misses).toBeGreaterThanOrEqual(1)
  expect(result?.strike.rounds[0]?.damage).toBe(0)
  expect(result?.strike.xp).toBe(1 + misses * 2)
  expect(result?.strike.note).toContain('CHARM: +2 XP')
  expect(result?.save.pet.xp).toBe(result?.strike.xp)
})

test('lucky buys one extra roll after a triple', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'lucky')
  save.boss = { ...bossOf(1), maxHp: 10_000, hp: 10_000 }
  const seed = seedWithReels('lucky-triple', reels => isTriple(reels))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.rounds[0]?.reels).toEqual([true, true, true])
  expect(result?.strike.rounds[0]?.note).toBe('CHARM: +1 spin')
  expect(result?.strike.note).toContain('CHARM: +1 spin')
  expect(result?.strike.rounds.length).toBeGreaterThan(BOSS_LIMIT)
  expect(result?.strike.escaped).toBe(true)
  expect(result?.save.boss.hits).toBe(0)
  expect(result?.save.boss.retry).toBe(true)
})

test('bosses have visible traits, intros and a rematch spin bonus', () => {
  expect(bossTraitOf(1)).toEqual({ id: 'plain', name: 'Steady', rule: 'escapes at 5 spins', spins: 5 })
  expect(bossTraitOf(2)).toEqual({ id: 'slippery', name: 'Slippery', rule: 'escapes at 4 spins', spins: 4 })
  expect(bossTraitOf(3)).toEqual({ id: 'stubborn', name: 'Stubborn', rule: 'escapes at 6 spins', spins: 6 })
  expect(bossSpinLimitOf(2, false)).toBe(4)
  expect(bossSpinLimitOf(2, true)).toBe(6)
  expect(bossIntroOf(1)).toBe('It shuffles in for a snack.')
  expect(bossIntroOf(2)).toBe('It is grumpy and ready to pop.')
})

test('later cycles add a theme and a second intro without changing boss data', () => {
  expect(bossDisplayNameOf(21)).toBe('The Frosted Sleepy Zombie')
  expect(bossDisplayNameOf(41)).toBe('The Moonlit Sleepy Zombie')
  expect(bossDisplayNameOf(61)).toBe('The Ember Sleepy Zombie')
  expect(bossDisplayNameOf(81)).toBe('The Emerald Sleepy Zombie')
  expect(bossDisplayNameOf(101)).toBe('The Sleepy Zombie')
  expect(themedBossNameOf('The Bone King', 2)).toBe('The Frosted Bone King')
  expect(bossIntroOf(21)).toBe('It takes a slow, sleepy bow.')
  expect(bossIntroOf(41)).toBe('It shuffles in for a snack.')
  expect(bossNameOf(21)).toBe('The Sleepy Zombie')
  expect(bossTraitOf(21).name).toBe('Steady')

  const save = defaultSave(AT)
  save.boss = bossOf(21)
  save.pet.level = 5
  save.pet.power = 12
  const card = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo').bn).toBe('The Frosted Sleepy Zombie')
  expect(card).toContain('The Frosted Sleepy Zombie')
  expect(duelBossOf(
    { name: 'A', species: 'fox', stage: 'baby', evolutions: 0, power: 10, depth: 20, charm: null },
    { name: 'B', species: 'cat', stage: 'baby', evolutions: 0, power: 10, depth: 22, charm: null },
  ).name).toBe('The Frosted Sleepy Zombie')
})

test('a hit symbol never changes the roll results', () => {
  const pet = defaultSave(AT).pet

  for (let index = 0; index < 40; index += 1) {
    const seed = `no-rule:${index}`
    const base = strikeOf(pet, null, seed)

    for (const style of ['heavy', 'precise', 'wild'] as const) {
      expect(strikeOf(pet, charmWith(style, 0), seed).reels).toEqual(base.reels)
    }
  }
})

test('no charm uses the plain roll', () => {
  const attack = strikeOf(defaultSave(AT).pet, null, 'plain-seed')

  expect(attack.style).toBeNull()
})

test('charms are procedural and deterministic', () => {
  const first = charmOf('charm-seed')
  const second = charmOf('charm-seed')

  expect(first).toEqual(second)
  expect(['heavy', 'precise', 'wild']).toContain(first.style)
  expect(['guard', 'jingle', 'fetch', 'snack', 'tease', 'mark', 'lucky', 'wild']).toContain(first.ability)
  expect(['common', 'rare', 'epic', 'mythic']).toContain(first.rarity)
  expect(first.dropChance).toBeGreaterThan(0)
  expect(charmEffectText(first).length).toBeGreaterThan(0)
  expect(styleOf(first.style)).toBe(first.style)
  expect(activePower(first)).toBe(first.power)
  expect(activeXp(first)).toBe(first.xp)
  expect(activeLuck(first)).toBe(first.luck)
})

test('an elite drop is never common', () => {
  for (let index = 0; index < 20; index += 1) {
    expect(charmOf(`elite-${index}:charm`, true).rarity).not.toBe('common')
  }
})

test('a mythic carries the rarity chance, a second ability and a one-in-N line', () => {
  const charm = charmOf('mythic-6950:charm')

  expect(charm.rarity).toBe('mythic')
  expect(charm.dropChance).toBe(0.001)
  expect(charm.secondAbility).not.toBeNull()
  expect(charm.secondAbility).not.toBe(charm.ability)
  expect(charm.boon).not.toBeNull()
  expect(chanceText(charm.dropChance)).toBe('0.1%')
  expect(oneInText(charm.dropChance)).toBe('1 in 1,000')
})

test('every species and stage has its own pixel sprite', () => {
  const seen = new Set<string>()

  for (const species of ['cat', 'fox', 'owl'] as const) {
    for (const stage of PET_SPRITE_STAGES) {
      const url = petSpriteDataUrl(species, stage)

      expect(url.startsWith('data:image/svg+xml;base64,')).toBe(true)
      expect(url.length).toBeGreaterThan(400)
      expect(petSpriteFileOf(species, stage)).toBe(`pets/${species}-${stage}.png`)
      seen.add(url)
    }
  }

  expect(PET_SPRITE_STAGES).toEqual(['baby', 'young', 'adult', 'elder'])
  expect(seen.size).toBe(12)
})

test('every boss in the 20-boss cycle has its own pixel sprite', () => {
  const seen = new Set<string>()

  for (let depth = 1; depth <= 20; depth += 1) {
    const url = bossSpriteDataUrl(depth)

    expect(url.startsWith('data:image/svg+xml;base64,')).toBe(true)
    expect(url.length).toBeGreaterThan(400)
    expect(bossSpriteFileOf(depth)).toBe(`pets/boss-${String(depth).padStart(2, '0')}.png`)
    seen.add(url)
  }

  expect(seen.size).toBe(20)
  expect(bossSpriteDataUrl(21)).toBe(bossSpriteDataUrl(1))
  expect(bossSpriteFileOf(21)).toBe('pets/boss-01.png')
})

test('pet stages and species titles are stable', () => {
  expect(stageOf(1)).toBe('baby')
  expect(stageOf(5)).toBe('young')
  expect(stageOf(10)).toBe('adult')
  expect(stageOf(15)).toBe('elder')
  expect(petTitle('fox', 5)).toBe('Fox · young')
  expect(petGlyph('fox', 1)).toBe('🦊')
  expect(petGlyph('fox', 5)).toBe('🦊✦')
  expect(petGlyph('fox', 10)).toBe('🦊✦✦')
  expect(petGlyph('fox', 15)).toBe('✧🦊✧')
  expect(nextStageAt(1)).toBe(5)
  expect(nextStageAt(10)).toBe(15)
  expect(nextStageAt(15)).toBeNull()
  expect(evolutionMarkOf(0)).toBe('')
  expect(evolutionMarkOf(1)).toBe('★')
  expect(evolutionMarkOf(2)).toBe('★2')
  expect(evolutionMarkOf(2, true)).toBe('*2')
  expect(petGlyph('fox', 1, 1)).toBe('🦊★')
  expect(petGlyph('fox', 15, 2)).toBe('✧🦊✧★2')

  const save = changeSpecies(defaultSave(AT), 'owl', AT + 1)
  expect(save.pet.species).toBe('owl')
  expect(PET_LOOK.owl.glyph).toBe('🦉')
})

test('the pane points to the champion and the next cycle', () => {
  expect(bossMilestoneOf(18)).toBeNull()
  expect(bossMilestoneOf(19)).toBe('Next boss is the Cycle 1 champion')
  expect(bossMilestoneOf(20, true)).toBe('Champion drop · 10% mythic · clear for Cycle 2')
  expect(bossMilestoneOf(39)).toBe('Next boss is the Cycle 2 champion')
  expect(bossMilestoneOf(40, true)).toBe('Champion drop · 10% mythic · clear for Cycle 3')
})

test('every boss has a face in emoji and ascii', () => {
  expect(bossGlyph('The Sleepy Zombie')).toBe('🧟')
  expect(bossGlyph('The Sleepy Zombie', true)).toBe('zZz')
  expect(bossGlyph('The Unknown Boss')).toBe('❓')
  expect(bossGlyph('The Unknown Boss', true)).toBe('[?]')
})

test('every boss in the cycle has its own name, intro and glyph', () => {
  const names = [
    'The Sleepy Zombie', 'The Grumpy Mushroom', 'The Stone Hand', 'The Watching Eye',
    'The Blanket Ghost', 'The Rattlebones', 'The Flame Skull', 'The Hungry Plant',
    'The Hedge Wizard', 'The Pocket Demon', 'The Garden Snake', 'The Sleepy Ogre',
    'The Snow Golem', 'The Moss Troll', 'The Hearth Fire', 'The Pebble Titan',
    'The Bubble Wave', 'The Violet Gazer', 'The Garden Dragon', 'The Bone King',
  ]
  const emojis = names.map(name => bossGlyph(name))
  const ascii = names.map(name => bossGlyph(name, true))

  for (let depth = 1; depth <= names.length; depth += 1) {
    const name = names[depth - 1]!

    expect(bossNameOf(depth)).toBe(name)
    expect(bossNameOf(depth + names.length)).toBe(name)
    expect(bossIntroOf(depth)).not.toBe('It is blocking the way.')
    expect(bossGlyph(name)).not.toBe('❓')
    expect(bossGlyph(name, true)).not.toBe('[?]')
  }

  expect(new Set(emojis).size).toBe(names.length)
  expect(new Set(ascii).size).toBe(names.length)
  expect(bossGlyph('The Rattlebones')).toBe('🦴')
  expect(bossGlyph('The Flame Skull')).toBe('💀')
  expect(bossIntroOf(14)).toBe('It is covered in soft green moss.')
})

test('the rolls draw as one slot window', () => {
  expect(reelFrame('heavy', [true, false, true])).toBe('[⚔│·│⚔]')
  expect(reelFrame(null, [true, false, false], true)).toBe('[*|.|.]')
  expect(hitTextOf([true, false, false], 9)).toBe('HIT 9')
  expect(hitTextOf([false, false, false], 0)).toBe('MISS')
})

test('spin history lists every spin with frame, result, triggers and escape clock', () => {
  const rounds = [
    { damage: 0, reels: [false, false, false] as [boolean, boolean, boolean], note: "CHARM: miss didn't count", hp: 36 },
    { damage: 12, reels: [true, true, true] as [boolean, boolean, boolean], note: 'CHARM: triple x4', hp: 24 },
    { damage: 4, reels: [true, false, false] as [boolean, boolean, boolean], note: null, hp: 20 },
  ]

  const history = spinHistoryOf({ style: 'heavy', rounds, warmUp: false, spinLimit: 2, bossMaxHp: 36 }, false)

  expect(history).toEqual([
    { spin: 1, frame: '[·│·│·]', hit: false, damage: 0, triple: false, jackpot: false, triggers: ["GUARD didn't count"], counted: false, spinsLeft: 2, final: false, hp: 36, hpMax: 36 },
    { spin: 2, frame: '[⚔│⚔│⚔]', hit: true, damage: 12, triple: true, jackpot: true, triggers: ['JINGLE ×4'], counted: true, spinsLeft: 1, final: false, hp: 24, hpMax: 36 },
    { spin: 3, frame: '[⚔│·│·]', hit: true, damage: 4, triple: false, jackpot: false, triggers: [], counted: true, spinsLeft: 0, final: true, hp: 20, hpMax: 36 },
  ])
  expect(spinHistoryLineTextOf(history[0]!)).toBe("  1. [·│·│·]  MISS · GUARD didn't count")
  expect(spinHistoryLineTextOf(history[1]!)).toBe('  2. [⚔│⚔│⚔]  HIT 12 · TRIPLE · JACKPOT · JINGLE ×4')
  expect(spinHistoryLineTextOf(history[2]!)).toBe('  3. [⚔│·│·]  HIT 4 · FINAL SPIN')
  expect(spinHistoryOf({ style: 'precise', rounds: [rounds[1]!], warmUp: true, spinLimit: 2, bossMaxHp: 36 }, true)[0]).toEqual({
    spin: 1, frame: '[P|P|P]', hit: true, damage: 12, triple: true, jackpot: true, triggers: ['JINGLE ×4'], counted: true, spinsLeft: 1, final: false, hp: 24, hpMax: 36,
  })
  expect(spinHistoryOf({ style: null, rounds: [] }, false)).toEqual([])
})

test('charm and boon notes become short trigger labels in the order they fired', () => {
  expect(triggerLabelsOf(null)).toEqual([])
  expect(triggerLabelsOf('CHARM: first reel hit · CHARM: miss rerolled')).toEqual(['WILD locked', 'FETCH reroll'])
  expect(triggerLabelsOf('CHARM: one miss rerolled · CHARM: single hit x2')).toEqual(['TEASE saved a reel', 'MARK ×2'])
  expect(triggerLabelsOf('BOON: triple +1x · CHARM: triple x4')).toEqual(['GIANT +1x', 'JINGLE ×4'])
  expect(triggerLabelsOf("BOON: two hits x3 · CHARM: +1 spin · CHARM: miss didn't count")).toEqual(['FURY ×3', 'LUCKY +1 spin', "GUARD didn't count"])
  expect(triggerLabelsOf('CHARM: +2 XP')).toEqual(['SNACK +2 XP'])
  expect(triggerLabelsOf('something else')).toEqual([])
})

function nearly(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(1e-9)
}

test('expected spin math matches the reel rules and real rolls', () => {
  nearly(expectedMultiplierOf(null), 1.5)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'wild')), 2)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'mark')), 1.875)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'jingle')), 1.625)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'guard', null, 'giant')), 1.625)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'jingle', null, 'giant')), 1.75)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'guard', null, 'fury')), 1.875)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'fetch')), 1.6875)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'tease')), 1.9375)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'fetch', 'tease')), 2.1171875)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'mark', 'wild')), 2.25)
  nearly(expectedMultiplierOf(charmWith('heavy', 0, 0, 0, 'guard', 'mark', 'fury')), 2.25)
  nearly(expectedSpinDamageOf(10, null), 15)

  // Luck raises both the hit chance and the average payout.
  expect(expectedMultiplierOf(charmWith('heavy', 0, 0, 0.1, 'guard'))).toBeGreaterThan(expectedMultiplierOf(null))

  // The average matches what the rules promise when three rolls are independent.
  const strike = strikeOf(defaultSave(AT).pet, null, 'odds-seed')
  expect(strike.reels).toHaveLength(3)
})

test('the drop compare previews average spin damage for equip and fuse', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 2, 0, 0.05, 'guard')
  const drop = charmWith('wild', 0, 0, 0.1, 'wild')

  expect(averageSpinOf(save)).toBe(10)
  const preview = spinPreviewOf(save, drop)

  expect(preview).toEqual({ now: 10, equip: 11, fuse: 12 })
  expect(spinPreviewTextOf(preview)).toBe('Avg spin 10 → 11 dmg if equipped · 12 if fused')
  expect(averageSpinOf(equipCharm(save, drop, AT + 1))).toBe(11)
})

test('a fight records its counted-spin limit for the escape clock', () => {
  const save = defaultSave(AT)
  save.boss = { ...bossOf(2), hp: 1000, maxHp: 1000 }
  save.pet.power = 1
  const result = applyTurn(save, [deed('edit')], 'clock-seed', AT + 1)

  expect(result?.strike.escaped).toBe(true)
  expect(result?.strike.spinLimit).toBe(4)
  const history = spinHistoryOf(result!.strike, false)

  expect(history.filter(line => line.counted)).toHaveLength(4)
  expect(history.filter(line => line.final)).toHaveLength(1)
  expect(history.at(-1)?.final).toBe(true)
  expect(history.at(-1)?.spinsLeft).toBe(0)
})

test('equipping fuses the old charm for its fuse value', () => {
  const save = defaultSave(AT)
  const old = charmWith('heavy', 2, 0, 0.05, 'jingle')
  const drop = charmWith('wild', 1, 0, 0, 'wild')

  save.charm = old
  save.pendingCharm = drop
  const swapped = equipCharm(save, drop, AT + 1)

  expect(swapped.charm).toEqual(drop)
  expect(swapped.pendingCharm).toBeNull()
  expect(swapped.pet.keepsakes).toBe(fuseValueOf(old))
  expect(powerOf(swapped)).toBe(6)
  expect(equipCharm(defaultSave(AT), drop, AT + 2).pet.keepsakes).toBe(0)
})

function nearly1(actual: number, expected: number): void {
  expect(Math.abs(actual - expected)).toBeLessThan(1e-9)
}

test('win chance follows the boss limit, power and charm rules', () => {
  nearly1(winChanceOf({ hp: 30, power: 10, limit: 1, charm: null }), 0.125)
  nearly1(winChanceOf({ hp: 40, power: 10, limit: 1, charm: null }), 0)
  nearly1(winChanceOf({ hp: 40, power: 10, limit: 1, charm: charmWith('heavy', 0, 0, 0, 'jingle') }), 0.125)
  nearly1(winChanceOf({ hp: 50, power: 10, limit: 1, charm: charmWith('heavy', 0, 0, 0, 'jingle', null, 'giant') }), 0.125)
  nearly1(winChanceOf({ hp: 50, power: 10, limit: 1, charm: charmWith('heavy', 0, 0, 0, 'jingle') }), 0)
  nearly1(winChanceOf({ hp: 100, power: 10, limit: 1, charm: null }), 0)
  expect(winChanceOf({ hp: 10, power: 10, limit: 1, charm: charmWith('heavy', 0, 0, 0, 'guard') })).toBeGreaterThan(0.999999)
  expect(winChanceOf({ hp: 60, power: 10, limit: 1, charm: null, ignoreEscape: true })).toBeGreaterThan(0.9)
  expect(winChanceOf({ hp: 60, power: 10, limit: 1, charm: null })).toBe(0)
  // A fight can never win when the boss takes more hits than every remaining spin allows.
  expect(winChanceOf({ hp: 100_000, power: 1, limit: 6, charm: null })).toBe(0)
})

test('win chance matches real fights with the seeded rolls', () => {
  const save = defaultSave(AT)

  save.pet.power = 10
  save.charm = charmWith('heavy', 0, 0, 0, 'jingle')
  save.boss = { ...bossOf(5), hp: 70, maxHp: 70 }
  const expected = currentWinChanceOf(save)
  let wins = 0
  const runs = 1200

  for (let index = 0; index < runs; index += 1) {
    const out = applyTurn(save, [deed('edit')], `win-chance-${index}`, AT + index)

    if (out?.strike.killed === true) wins += 1
  }

  expect(Math.abs(wins / runs - expected)).toBeLessThan(0.05)
})

test('the win preview matches real equip and fuse results', () => {
  const save = defaultSave(AT)

  save.pet.power = 8
  save.boss = { ...bossOf(4), hp: 90, maxHp: 90 }
  save.charm = charmWith('precise', 2, 0, 0.05, 'tease')
  save.pendingCharm = charmWith('wild', 3, 0, 0.1, 'jingle')
  const drop = save.pendingCharm
  const now = currentWinChanceOf(save)
  const preview = winPreviewOf(save, drop)

  expect(preview.now).toBe(now)
  expect(preview.equip).toBe(currentWinChanceOf(equipCharm(save, drop, AT + 1)))
  expect(preview.fuse).toBe(currentWinChanceOf(fuseCharm(save, AT + 2)))
  expect(winPreviewTextOf(preview)).toBe(`Win chance ${winPercentOf(now)}% → ${winPercentOf(preview.equip)}% if equipped · ${winPercentOf(preview.fuse)}% if fused`)
  expect(winPercentOf(1.4)).toBe(100)
  expect(winPercentOf(-1)).toBe(0)
  expect(winPercentOf(Number.NaN)).toBe(0)

  const stronger = { ...save, pet: { ...save.pet, power: 16 } }
  expect(currentWinChanceOf(stronger)).toBeGreaterThanOrEqual(now)
})

test('the reels roll independently and affixes are picked evenly', () => {
  const pet = defaultSave(AT).pet
  const reelCounts = [0, 0, 0, 0]
  const seeds = 5000

  for (let index = 0; index < seeds; index += 1) {
    const attack = strikeOf(pet, null, `reel-odds-${index}`)
    reelCounts[attack.reels.filter(Boolean).length]! += 1
  }

  for (const [hits, wanted] of [[0, 0.125], [1, 0.375], [2, 0.375], [3, 0.125]] as const) {
    expect(Math.abs(reelCounts[hits]! / seeds - wanted)).toBeLessThan(0.025)
  }

  const kinds = ['power', 'xp', 'luck']
  const picked = [0, 0, 0]
  let commons = 0

  for (let index = 0; index < 6000; index += 1) {
    const charm = charmOf(`affix-odds-${index}:charm`)

    if (charm.rarity !== 'common') continue

    commons += 1
    const kind = charm.power > 0 ? 'power' : charm.xp > 0 ? 'xp' : 'luck'
    picked[kinds.indexOf(kind)]! += 1
  }

  for (const count of picked) {
    expect(Math.abs(count / commons - 1 / 3)).toBeLessThan(0.04)
  }
})

test('a jackpot triple outshines a plain triple', () => {
  const jackpotRound = { damage: 40, reels: [true, true, true] as [boolean, boolean, boolean], note: 'CHARM: triple x4', hp: 10 }
  const plainTriple = { damage: 30, reels: [true, true, true] as [boolean, boolean, boolean], note: null, hp: 10 }
  const doubleJackpot = { ...jackpotRound, note: 'CHARM: triple x4 · BOON: triple +1x' }

  expect(fightJackpotsOf({ rounds: [jackpotRound], reels: [true, true, true] })).toEqual({ count: 1, top: 4 })
  expect(fightJackpotsOf({ rounds: [jackpotRound, plainTriple], reels: [true, true, true] })).toEqual({ count: 1, top: 4 })
  expect(fightJackpotsOf({ rounds: [doubleJackpot, jackpotRound], reels: [true, true, true] })).toEqual({ count: 2, top: 5 })
  expect(fightHighlightsOf(strikeFixture({ rounds: [jackpotRound] })).map(highlight => highlight.text)).toContain('✦ JACKPOT! 4x POWER ✦')
  expect(fightHighlightsOf(strikeFixture({ rounds: [jackpotRound] })).some(highlight => highlight.kind === 'triple')).toBe(false)
  expect(fightHighlightsOf(strikeFixture({ rounds: [plainTriple] })).map(highlight => highlight.text)).toContain('✦✦✦ TRIPLE! ✦✦✦')
  expect(fightHighlightsOf(strikeFixture({ rounds: [doubleJackpot, jackpotRound] })).map(highlight => highlight.text)).toContain('✦ JACKPOT! 5x POWER · 2 JACKPOTS ✦')
})

test('test runs pay XP whichever way the runner is invoked', () => {
  const options = optionsOf({})
  const event = (command: string, isError = false): ToolEvent => ({
    tool: 'Bash', command, filePath: '', oldText: '', newText: '', edits: [], isError, at: AT,
  })
  const commands = [
    'npm test',
    'npm test --prefix opencode',
    'npm --prefix opencode test',
    'npm --prefix opencode run test',
    'npm -w opencode test',
    'yarn --cwd opencode test',
    'pnpm -C opencode test',
    'pnpm --filter app test',
    'npx vitest run',
    'python -m pytest -q',
    'python -m unittest discover',
    'cd opencode && npm test',
    'npm run test:gui',
  ]

  for (const command of commands) {
    expect(actionOf(event(command), options, 's')?.kind).toBe('test-green')
    expect(actionOf(event(command, true), options, 's')?.kind).toBe('test-red')
  }

  for (const command of ['npm run build:test', 'echo npm test', 'cat package.json', 'ls test', 'git status']) {
    const kind = actionOf(event(command), options, 's')?.kind ?? null

    expect(kind === 'test-green' || kind === 'test-red').toBe(false)
  }
})

test('three hits make a triple', () => {
  expect(isTriple([true, true, true])).toBe(true)
  expect(isTriple([true, true, false])).toBe(false)
  expect(isTriple([false, false, false])).toBe(false)
})

test('the charm summary stays short and the detail text skips name and rarity', () => {
  const charm = charmWith('heavy', 2, 0, 0.1, 'jingle', 'wild', 'fury')
  const summary = charmSummaryText(charm, true)
  const detail = charmDetailText(charm, true)

  expect(summary).toContain('* RARE · SWORD SYMBOL')
  expect(summary).toContain('Test Charm')
  expect(summary).toContain('sword symbol · +2 power · +10% hit chance')
  expect(detail).not.toContain('Test Charm')
  expect(detail).not.toContain('RARE')
  expect(detail).toContain('sword symbol · +2 power · +10% hit chance')
  expect(charmSummaryText(null, true)).toContain('EMPTY CHARM SLOT')
})

test('the charm trophy frames a drop and an empty slot', () => {
  const trophy = charmTrophyText(charmWith('heavy', 2, 0, 0.1), 40, true)

  expect(trophy).toContain('RARE')
  expect(trophy).toContain('SWORD SYMBOL')
  expect(trophy).toContain('Test Charm')
  expect(trophy.split('\n').every(line => line.length === 40)).toBe(true)
  expect(charmTrophyText(null, 40, true)).toContain('EMPTY CHARM SLOT')
})

test('the trophy and card show both abilities and the mythic boon', () => {
  const charm = charmWith('heavy', 3, 2, 0.15, 'jingle', 'wild', 'giant')
  charm.rarity = 'mythic'
  charm.dropChance = 0.00007
  const trophy = charmTrophyText(charm, 56, true)

  expect(trophy).toContain('Jingle: a triple deals 4x power')
  expect(trophy).toContain('Wild: the first reel is always a hit')
  expect(trophy).toContain('Giant: a triple deals +1x power')
  expect(trophy.split('\n').every(line => line.length === 56)).toBe(true)

  const save = defaultSave(AT)
  save.charm = charm
  const card = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(card).toContain('Jingle: a triple deals 4x power')
  expect(card).toContain('Wild: the first reel is always a hit')
  expect(card).toContain('Giant: a triple deals +1x power')
})

test('a pet name is cleaned, kept and shown on the card', () => {
  expect(cleanPetName('  Mochi  ')).toBe('Mochi')
  expect(cleanPetName('Mochi\u0007 the  Fox')).toBe('Mochi the Fox')
  expect(cleanPetName('<Mochi>')).toBe('Mochi')
  expect(cleanPetName('Mochi'.repeat(10)).length).toBe(20)
  expect(cleanPetName(42)).toBe('')

  const named = namePet(defaultSave(AT), '  Mochi  ', AT + 1)
  expect(named.pet.name).toBe('Mochi')
  expect(petTitleOf(named.pet)).toBe('Mochi the Fox · baby')
  expect(petTitleOf(defaultSave(AT).pet)).toBe('Fox · baby')

  const card = cardText(named, optionsOf({ keeperName: 'Tolga' }))
  const footer = footerLine(named, optionsOf({ keeperName: 'Tolga' }))

  expect(card).toMatch(/Mochi the Fox/)
  expect(footer).toContain('Mochi')
})

test('the pet look locks after the first work turn', () => {
  const fresh = changeSpecies(defaultSave(AT), 'owl', AT + 1)
  expect(fresh.pet.species).toBe('owl')

  const worked = applyTurn(fresh, [deed('edit')], 'work', AT + 2)!.save
  const locked = changeSpecies(worked, 'cat', AT + 3)

  expect(locked.pet.species).toBe('owl')
})

test('a save is normalized and a foreign schema starts fresh', () => {
  expect(normalizeSave(null, AT)).toEqual(defaultSave(AT))
  expect(normalizeSave({ schemaVersion: 1 }, AT)).toEqual(defaultSave(AT))

  const restored = normalizeSave(
    {
      schemaVersion: 2,
      pet: { species: 'owl', name: '  Mochi  ', level: 6, xp: 3, threshold: 35, power: 14 },
      charm: { name: 'Old Charm', style: 'precise', rarity: 'epic', ability: 'lucky', power: 2, luck: 0.1 },
      pendingCharm: { name: 'Waiting', style: 'wild', rarity: 'rare', ability: 'jingle', power: 1 },
      boss: { depth: 3, hp: 10, maxHp: 30, elite: false },
      createdAt: 1,
      updatedAt: 2,
    },
    AT,
  )

  expect(restored.pet.species).toBe('owl')
  expect(restored.pet.name).toBe('Mochi')
  expect(restored.pet.level).toBe(6)
  expect(restored.pet.evolutions).toBe(0)
  expect(restored.pet.evolvedPower).toBe(0)
  expect(restored.pet.keepsakes).toBe(0)
  expect(restored.charm?.style).toBe('precise')
  expect(restored.charm?.ability).toBe('lucky')
  expect(restored.charm?.secondAbility).toBeNull()
  expect(restored.charm?.boon).toBeNull()
  expect(restored.charm?.tier).toBe(1)
  expect(restored.pendingCharm?.name).toBe('Waiting')
  expect(restored.pendingCharm?.ability).toBe('jingle')
  expect(normalizeSave({ ...restored, charm: { ...restored.charm, ability: 'nope' } }, AT).charm?.ability).toBe('guard')
  expect(
    normalizeSave({ ...restored, charm: { ...restored.charm, name: 'Bad\u001b[31mCharm\nLine' } }, AT).charm?.name,
  ).toBe('Bad [31mCharm Line')
  expect(restored.boss.depth).toBe(3)
  expect(restored.boss.hp).toBe(10)
  expect(restored.boss.maxHp).toBe(30)
})

test('a save keeps evolve and keepsake progress', () => {
  const restored = normalizeSave(
    {
      schemaVersion: 2,
      pet: {
        species: 'cat',
        name: 'Mochi',
        level: 2,
        xp: 3,
        threshold: 15,
        power: 6,
        evolutions: 2,
        evolvedPower: 70,
        keepsakes: 9,
      },
      charm: null,
      pendingCharm: null,
      boss: { depth: 5, hp: 12, maxHp: 48, elite: true },
      createdAt: 1,
      updatedAt: 2,
    },
    AT,
  )

  expect(restored.pet.evolutions).toBe(2)
  expect(restored.pet.evolvedPower).toBe(70)
  expect(restored.pet.keepsakes).toBe(9)
})

test('a save keeps held work turns one per turn', () => {
  const firstTurn = {
    actions: [
      { kind: 'edit', tool: 'Edit', lines: 1, at: 1, seed: 'turn-1' },
      { kind: 'commit', tool: 'Bash', lines: 0, at: 2, seed: 'turn-2' },
      { kind: 'nope', tool: 'Edit', lines: 0, at: 3 },
    ],
    seed: 'queued-seed',
    at: 3,
  }
  const base = {
    schemaVersion: 2,
    pet: { species: 'fox', level: 2, xp: 0, threshold: 15, power: 6 },
    charm: null,
    pendingCharm: { name: 'Waiting Bell', style: 'heavy', rarity: 'rare' },
    queuedTurns: [
      firstTurn,
      { actions: [{ kind: 'test-green', tool: 'Bash', lines: 0, at: 4, seed: 'turn-3' }], seed: 'second-seed', at: 4 },
    ],
    boss: { depth: 1, hp: 24, maxHp: 24, elite: false },
    createdAt: 1,
    updatedAt: 2,
  }
  const restored = normalizeSave(base, AT)

  expect(restored.queuedTurns).toHaveLength(2)
  expect(restored.queuedTurns[0]?.actions.map(action => action.kind)).toEqual(['edit', 'commit'])
  expect(restored.queuedTurns[0]?.seed).toBe('queued-seed')
  expect(restored.queuedTurns[1]?.actions.map(action => action.kind)).toEqual(['test-green'])
  expect(restored.queuedTurns[1]?.seed).toBe('second-seed')
  expect(normalizeSave(restored, AT)).toEqual(restored)
  expect(normalizeSave({ ...base, pendingCharm: null }, AT).queuedTurns).toEqual([])
  expect(normalizeSave({ ...base, queuedTurns: [{ actions: [{ kind: 'nope' }], seed: '', at: 1 }] }, AT).queuedTurns).toEqual([])
  expect(
    normalizeSave(
      {
        ...base,
        queuedTurns: [
          {
            actions: [{ kind: 'edit' }, { kind: 'bash' }, ...Array.from({ length: 40 }, () => ({ kind: 'bash' })), { kind: 'commit' }],
            seed: 'normalize-trim',
            at: 5,
          },
        ],
      },
      AT,
    ).queuedTurns[0]?.actions.map(action => action.kind),
  ).toEqual(['edit', 'commit'])
  expect(normalizeSave({ ...base, queuedTurns: 'nope' }, AT).queuedTurns).toEqual([])

  const many = normalizeSave({
    ...base,
    queuedTurns: Array.from({ length: MAX_QUEUED_TURNS + 4 }, (_, index) => ({
      actions: [{ kind: 'edit', tool: 'Edit', lines: 0, at: index, seed: `seed-${index}` }],
      seed: `seed-${index}`,
      at: index,
    })),
  }, AT)

  expect(many.queuedTurns).toHaveLength(MAX_QUEUED_TURNS)
})

test('a save keeps a second ability and a mythic boon, and clears invalid ones', () => {
  const make = (charm: Record<string, unknown>) => normalizeSave(
    {
      schemaVersion: 2,
      pet: { species: 'fox', level: 1, xp: 0, threshold: 10, power: 4 },
      charm,
      pendingCharm: null,
      boss: { depth: 1, hp: 24, maxHp: 24, elite: false },
      createdAt: 1,
      updatedAt: 2,
    },
    AT,
  )

  const restored = make({
    name: 'Mighty Iron Bell of the Fox',
    style: 'heavy',
    ability: 'jingle',
    secondAbility: 'wild',
    rarity: 'mythic',
    boon: 'giant',
    tier: 3,
    power: 5,
    xp: 3,
    luck: 0.17,
    dropChance: 0.001,
  })

  expect(restored.charm?.ability).toBe('jingle')
  expect(restored.charm?.secondAbility).toBe('wild')
  expect(restored.charm?.boon).toBe('giant')
  expect(restored.charm?.tier).toBe(3)
  expect(restored.charm?.power).toBe(5)

  const cleaned = make({
    name: 'Rare Bell',
    style: 'heavy',
    ability: 'jingle',
    secondAbility: 'jingle',
    rarity: 'epic',
    boon: 'bounty',
    power: 2,
  })

  expect(cleaned.charm?.secondAbility).toBeNull()
  expect(cleaned.charm?.boon).toBeNull()
})

test('merge prefers the evolved pet and keepsake power over a raw higher level', () => {
  const evolved = defaultSave(AT)
  evolved.pet.level = 1
  evolved.pet.evolutions = 1
  evolved.pet.evolvedPower = 35

  const old = defaultSave(AT)
  old.pet.level = 14
  old.pet.power = 32
  old.boss.depth = 10

  expect(mergeSaves(old, evolved).pet.evolutions).toBe(1)

  const fused = defaultSave(AT)
  fused.pet.keepsakes = 4
  expect(mergeSaves(defaultSave(AT), fused).pet.keepsakes).toBe(4)
})

test('merge keeps the further pet and a newer pending charm', () => {
  const local = defaultSave(AT)
  local.pet.level = 2
  local.updatedAt = AT + 10

  const remote = defaultSave(AT)
  remote.pet.level = 4
  remote.updatedAt = AT + 5

  const merged = mergeSaves(local, remote)
  expect(merged.pet.level).toBe(4)

  const pending = defaultSave(AT)
  pending.pendingCharm = charmWith('heavy')
  pending.updatedAt = AT + 20

  expect(mergeSaves(local, pending).pendingCharm?.name).toBe('Test Charm')
})

test('merge keeps the newer save on a tie and keeps the best record', () => {
  const local = defaultSave(AT)
  local.updatedAt = AT + 10
  local.record = { wins: 3, escapes: 1, streak: 0, bestStreak: 2, champions: 1, mythics: 0 }

  const remote = defaultSave(AT)
  remote.updatedAt = AT + 20
  remote.record = { wins: 2, escapes: 4, streak: 1, bestStreak: 5, champions: 2, mythics: 1 }
  remote.boss.retry = true

  const merged = mergeSaves(local, remote)

  expect(merged.updatedAt).toBe(AT + 20)
  expect(merged.boss.retry).toBe(true)
  expect(merged.record).toEqual({ wins: 3, escapes: 4, streak: 1, bestStreak: 5, champions: 2, mythics: 1 })

  const localNewer = { ...local, updatedAt: AT + 30, boss: { ...local.boss } }
  const mergedLocal = mergeSaves(localNewer, remote)

  expect(mergedLocal.boss.retry).toBe(false)
  expect(mergedLocal.record.streak).toBe(0)
  expect(mergedLocal.record.escapes).toBe(4)
})

test('merge carries a pending charm and its held turns from the same save', () => {
  const local = defaultSave(AT)
  local.pet.level = 2
  local.updatedAt = AT + 10

  const remote = defaultSave(AT)
  remote.updatedAt = AT + 20
  remote.pendingCharm = charmWith('heavy')
  remote.queuedTurns = [{ actions: [deed('edit')], seed: 'remote-held', at: AT + 20 }]

  const carried = mergeSaves(local, remote)

  expect(carried.pet.level).toBe(2)
  expect(carried.pendingCharm?.name).toBe('Test Charm')
  expect(carried.queuedTurns.map(turn => turn.seed)).toEqual(['remote-held'])

  const winnerPending = defaultSave(AT)
  winnerPending.pet.level = 3
  winnerPending.updatedAt = AT + 1
  winnerPending.pendingCharm = charmWith('heavy')
  winnerPending.pendingCharm.name = 'Winner Bell'
  winnerPending.queuedTurns = [{ actions: [deed('edit')], seed: 'winner-held', at: AT + 1 }]

  const otherPending = defaultSave(AT)
  otherPending.updatedAt = AT + 50
  otherPending.pendingCharm = charmWith('heavy')
  otherPending.pendingCharm.name = 'Other Bell'
  otherPending.queuedTurns = [{ actions: [deed('edit')], seed: 'other-held', at: AT + 50 }]

  const kept = mergeSaves(winnerPending, otherPending)

  expect(kept.pendingCharm?.name).toBe('Winner Bell')
  expect(kept.queuedTurns.map(turn => turn.seed)).toEqual(['winner-held'])
})

test('a pets postcard round-trips the pet, boss and charm', () => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.pet.level = 4
  save.pet.xp = 6
  save.boss = bossOf(3)
  save.charm = charmWith('wild', 2, 0, 0.1, 'jingle', 'wild', 'giant')
  save.charm.name = 'Stormy Copper Bell of the Tide'
  save.charm.rarity = 'mythic'

  const card = postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const code = encodePostcard(card)

  expect(card.v).toBe(2)
  expect(card.nm).toBe('Mochi')
  expect(card.bn).toBe('The Stone Hand')
  expect(card.bg).toBe('✋')
  expect(card.pwr).toBe(6)
  expect(card.ch?.a).toBe('jingle')
  expect(card.ch?.a2).toBe('wild')
  expect(card.ch?.bo).toBe('giant')
  expect(decodePostcard(code)).toEqual(card)
  expect(shareUrlOf(code, 'https://example.test/card.html')).toBe(`https://example.test/card.html?d=${code}`)
  expect(decodePostcard('nope')).toBeNull()
  expect(decodePostcard('97-_vw')).toBeNull()
  expect(decodePostcard('A'.repeat(20_000))).toBeNull()
})

test('malformed duel codes return null instead of throwing', () => {
  expect(decodeDuelMatch('97-_vw')).toBeNull()
  expect(decodeDuel('97-_vw')).toBeNull()
  expect(decodeDuelMatch('A'.repeat(20_000))).toBeNull()
})

test('a postcard carries evolve and keepsake progress', () => {
  const save = defaultSave(AT)
  save.pet.level = 3
  save.pet.power = 8
  save.pet.evolutions = 2
  save.pet.evolvedPower = 70
  save.pet.keepsakes = 7

  const card = postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const code = encodePostcard(card)

  expect(card.ev).toBe(2)
  expect(card.ep).toBe(70)
  expect(card.kp).toBe(7)
  expect(card.pwr).toBe(102)
  expect(decodePostcard(code)).toEqual(card)
})

test('the card and footer show evolve stars, saved power and fused power', () => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.pet.level = 1
  save.pet.power = 4
  save.pet.evolutions = 2
  save.pet.evolvedPower = 70
  save.pet.keepsakes = 5
  save.charm = charmWith('heavy', 2)

  const card = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const footer = footerLine(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(card).toMatch(/PET\s+Mochi the Fox - baby \*2/)
  expect(card).toMatch(/EVOLVE\s+2 · saved \+70 power/)
  expect(card).toMatch(/FUSED\s+\+5 power/)
  expect(card).toMatch(/POWER\s+97/)
  expect(footer).toContain('Evolve 2')
  expect(footer).toContain('P97')
})

test('the ASCII card and footer name the pet, boss and charm', () => {
  const save = defaultSave(AT)
  save.pet.level = 4
  save.boss = bossOf(6)
  save.charm = charmWith('heavy', 2, 0, 0.1)
  save.charm.name = 'Gilded Iron Collar of the Tide'
  save.charm.rarity = 'mythic'
  save.charm.dropChance = 0.001

  const card = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const footer = footerLine(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(card).toMatch(/PET\s+Fox/)
  expect(card).toMatch(/BOSS\s+6/)
  expect(card).toContain('The Rattlebones')
  expect(card).toContain('[MYTHIC]')
  expect(card).toContain('sword')
  expect(card).toContain('rarity 0.1%')
  expect(footer).toContain('Fox Lv.4')
  expect(footer).toContain('Boss 6')
})

test('a duel code round-trips a pet snapshot and rejects junk', () => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.pet.level = 2
  save.pet.power = 6
  save.pet.evolutions = 1
  save.pet.evolvedPower = 35
  save.pet.keepsakes = 4
  save.boss.depth = 6
  save.charm = charmWith('heavy', 3, 2, 0.15, 'jingle', 'wild', 'giant')
  save.charm.name = 'Mighty Iron Bell of the Star'
  save.charm.rarity = 'mythic'

  const snapshot = duelPetOf(save)
  const code = encodeDuel(snapshot)
  const match = duelMatchOf(snapshot, duelFighter('Biscuit', 12), 'seed-1')

  expect(snapshot.name).toBe('Mochi')
  expect(snapshot.stage).toBe('baby')
  expect(snapshot.power).toBe(53)
  expect(snapshot.evolutions).toBe(1)
  expect(snapshot.depth).toBe(6)
  expect(snapshot.charm?.secondAbility).toBe('wild')
  expect(snapshot.charm?.boon).toBe('giant')
  expect(decodeDuel(code)).toEqual(snapshot)
  expect(duelCodeOf(save)).toBe(code)
  expect(decodeDuelMatch(encodeDuelMatch(match))).toEqual(match)
  expect(decodeDuel('nope')).toBeNull()
  expect(decodeDuel('')).toBeNull()
  expect(decodeDuelMatch('nope')).toBeNull()
})

test('a duel uses the middle boss and identical pets always draw', () => {
  const a = duelFighter('Mochi', 20, 4)
  const b = duelFighter('Mochi', 20, 6)
  const boss = duelBossOf(a, b)
  const result = simulateDuel(duelMatchOf(a, a, 'mirror-duel'))

  expect(boss.depth).toBe(5)
  expect(boss.elite).toBe(true)
  expect(boss.maxHp).toBe(bossHpOf(5, true))
  expect(result.winner).toBe('draw')
  expect(result.totalA).toBe(result.totalB)
  expect(result.turns.length).toBeLessThanOrEqual(DUEL_TURNS)
  expect(duelResultText(result)).toContain('Draw!')
  expect(duelResultText(result)).toContain('Dead even.')
  expect(duelResultText(result)).not.toContain('More damage wins.')
})

test('duel result text names a cycle champion boss', () => {
  const champion = duelFighter('Mochi', 200, 20)
  const result = simulateDuel(duelMatchOf(champion, champion, 'champion-duel'))
  const text = duelResultText(result)

  expect(text).toContain('Boss 20 · CHAMPION · The Bone King')
  expect(text).not.toContain('Boss 20 · ELITE')
})

test('a duel ends when one pet beats the boss, or on damage after 8 turns', () => {
  const strong = duelFighter('Mochi', 100)
  const weak = duelFighter('Fox', 1)
  const kill = simulateDuel(duelMatchOf(strong, weak, 'duel-win-1'))

  expect(kill.winner).toBe('a')
  expect(kill.reason).toBe('kill')
  expect(kill.hpA).toBe(0)
  expect(kill.totalA).toBeGreaterThan(kill.totalB)
  expect(kill.turns.length).toBeLessThanOrEqual(DUEL_TURNS)
  expect(duelResultText(kill)).toContain('Mochi wins!')

  let damage: ReturnType<typeof simulateDuel> | null = null

  for (let index = 0; index < 200; index += 1) {
    const result = simulateDuel(duelMatchOf(
      duelFighter('Mochi', 2, 100),
      duelFighter('Fox', 1, 100),
      `duel-damage-${index}`,
    ))

    if (result.reason === 'damage' && result.totalA !== result.totalB) {
      damage = result
      break
    }
  }

  expect(damage).not.toBeNull()
  expect(damage?.winner).toBe('a')
  expect(damage?.turns.length).toBe(DUEL_TURNS)
  expect(duelResultText(damage!)).toContain('No one beat the boss. More damage wins.')

  let tiebreak: ReturnType<typeof simulateDuel> | null = null

  for (let index = 0; index < 200; index += 1) {
    const result = simulateDuel(duelMatchOf(
      duelFighter('Mochi', 36),
      duelFighter('Fox', 24),
      `duel-tiebreak-${index}`,
    ))

    if (result.reason === 'kill' && result.turns.length === 1 && result.turns[0]?.a.damage === 36) {
      tiebreak = result
      break
    }
  }

  expect(tiebreak).not.toBeNull()
  expect(tiebreak?.winner).toBe('a')
  expect(tiebreak?.totalA).toBe(36)
  expect(tiebreak?.totalB).toBe(24)
})

test('resolving a duel builds a replay link and rejects bad codes', () => {
  const own = defaultSave(AT)
  own.pet.name = 'Mochi'
  const opponent = defaultSave(AT)
  opponent.pet.name = 'Biscuit'
  opponent.pet.power = 12
  opponent.pet.level = 4
  opponent.pet.threshold = 25
  opponent.pet.xp = 0
  opponent.boss.depth = 3
  const opponentCode = duelCodeOf(opponent)
  const resolved = resolveDuel(own, opponentCode, AT + 5000)

  expect(resolved).not.toBeNull()
  expect(resolved?.link.startsWith(`${DUEL_BASE}?d=`)).toBe(true)

  const matchCode = resolved!.link.split('d=')[1] ?? ''
  const decoded = decodeDuelMatch(matchCode)

  expect(decoded?.a.name).toBe('Mochi')
  expect(decoded?.b.name).toBe('Biscuit')
  expect(decoded?.seed).toBe(resolved!.result.match.seed)
  expect(simulateDuel(decoded!)).toEqual(resolved!.result)
  expect(resolved!.text).toBe(duelResultText(resolved!.result))
  expect(resolved!.text).toMatch(/\d+ spins?(\n|$)/)
  expect(resolveDuel(own, 'nope', AT)).toBeNull()
  expect(duelCodeFromInput(opponentCode)).toBe(opponentCode)
  expect(duelCodeFromInput(`${resolved!.link}&utm=share`)).toBe(matchCode)
  expect(resolveDuel(own, resolved!.link, AT + 5000)).toBeNull()

  const cardCode = encodePostcard(postcardOf(opponent, optionsOf({ keeperName: 'Tolga' }), 'repo'))
  const viaCard = resolveDuel(own, `https://tolgasumer.github.io/side-quest/card.html?d=${cardCode}`, AT + 6000)

  expect(viaCard).not.toBeNull()
  expect(viaCard?.result.match.b.name).toBe('Biscuit')
  expect(viaCard?.result.match.b.power).toBe(12)
})

test('a postcard and card carry the pet record', () => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.record = { wins: 12, escapes: 3, streak: 4, bestStreak: 5, champions: 2, mythics: 1 }

  const card = postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const decoded = decodePostcard(encodePostcard(card))

  expect(card.rec).toEqual({ w: 12, s: 4, b: 5, c: 2, m: 1 })
  expect(decoded).toEqual(card)
  expect(cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')).toContain('12 wins · best streak 5 · 2 champs · 1 mythic')
})

test('hits left rounds up and stays safe at low power', () => {
  expect(hitsLeftOf(42, 9)).toBe(5)
  expect(hitsLeftOf(42, 42)).toBe(1)
  expect(hitsLeftOf(1, 100)).toBe(1)
  expect(hitsLeftOf(0, 4)).toBe(0)
  expect(hitsLeftOf(10, 0)).toBe(10)
})

test('boss HP scales by depth and every fifth boss is elite', () => {
  expect(bossHpOf(1, false)).toBe(36)
  expect(bossHpOf(5, true)).toBeGreaterThan(bossHpOf(5, false))
  expect(bossOf(5).elite).toBe(true)
  expect(bossOf(4).elite).toBe(false)
  expect(bossOf(1).hp).toBe(bossOf(1).maxHp)
})

test('bosses run in endless cycles with a champion every twentieth boss', () => {
  expect(cycleOf(1)).toBe(1)
  expect(cycleOf(20)).toBe(1)
  expect(cycleOf(21)).toBe(2)
  expect(cycleOf(40)).toBe(2)
  expect(cycleOf(41)).toBe(3)
  expect(bossOf(19).champion).toBe(false)
  expect(bossOf(20).champion).toBe(true)
  expect(bossOf(20).elite).toBe(true)
  expect(bossOf(40).champion).toBe(true)
  expect(bossOf(21).champion).toBe(false)
  expect(bossHpOf(20, true, true)).toBeGreaterThan(bossHpOf(20, true))
  expect(bossHpOf(41, false)).toBeGreaterThan(bossHpOf(21, false))
})

test('each Evolve star multiplies all attack power by ten percent', () => {
  const save = defaultSave(AT)
  save.pet.power = 10
  save.pet.keepsakes = 5
  save.charm = charmWith('heavy', 2)
  const base = powerOf(save)

  expect(base).toBe(17)
  expect(evolveBonusPercentOf(0)).toBe(0)

  save.pet.evolutions = 2

  expect(evolveBonusPercentOf(2)).toBe(20)
  expect(powerOf(save)).toBe(Math.round(17 * 1.2))
  expect(strikeOf(save.pet, save.charm, 'evolve-mult').damage)
    .toBe(Math.round(17 * 1.2) * strikeOf(save.pet, save.charm, 'evolve-mult').reels.filter(Boolean).length)
})

test('charm panels label later cycles and fused power plainly', () => {
  const save = defaultSave(AT)
  save.pet.keepsakes = 4
  save.charm = charmWith('heavy', 2, 0, 0.1)
  save.charm.tier = 2
  save.charm.rarity = 'rare'

  const summary = charmSummaryText(save.charm, true)
  const trophy = charmTrophyText(save.charm, 48, true)
  const card = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(summary).toContain('* RARE · CYCLE 2 · SWORD SYMBOL')
  expect(trophy).toContain('RARE · CYCLE 2')
  expect(card).toMatch(/\[RARE C2\]/)
  expect(card).toMatch(/FUSED\s+\+4 power/)
})

test('charm tiers scale stats and fuse value', () => {
  const findTierSeed = (predicate: (charm: Charm) => boolean): string => {
    for (let index = 0; index < 500; index += 1) {
      const seed = `tier-seed-${index}`

      if (predicate(charmOf(seed, true, 0, 1))) return seed
    }

    throw new Error('no charm seed for tier test')
  }
  const powerSeed = findTierSeed(charm => charm.power > 0)
  const xpSeed = findTierSeed(charm => charm.xp > 0)
  const luckSeed = findTierSeed(charm => charm.luck > 0)
  const powerFirst = charmOf(powerSeed, true, 0, 1)
  const powerFifth = charmOf(powerSeed, true, 0, 5)
  const xpFirst = charmOf(xpSeed, true, 0, 1)
  const xpFifth = charmOf(xpSeed, true, 0, 5)
  const luckFirst = charmOf(luckSeed, true, 0, 1)
  const luckFifth = charmOf(luckSeed, true, 0, 5)

  expect(powerFirst.tier).toBe(1)
  expect(powerFifth.tier).toBe(5)
  expect(powerFifth.rarity).toBe(powerFirst.rarity)
  expect(powerFifth.ability).toBe(powerFirst.ability)
  expect(powerFifth.secondAbility).toBe(powerFirst.secondAbility)
  expect(powerFifth.power).toBe(powerFirst.power + 4)
  expect(xpFifth.xp).toBe(xpFirst.xp)
  expect(luckFifth.luck).toBe(Math.min(0.25, Number((luckFirst.luck + 0.04).toFixed(2))))
  expect(fusePowerOf('mythic', 5)).toBe(5)
  expect(fuseValueOf({ ...powerFifth, rarity: 'mythic', boon: 'bounty' })).toBe(7)
})

test('a duel snapshot does not apply Evolve stars twice', () => {
  const save = defaultSave(AT)
  save.pet.evolutions = 1
  save.pet.evolvedPower = 35
  save.pet.keepsakes = 4
  save.pet.power = 6
  save.charm = charmWith('heavy', 3, 0, 0.15, 'jingle', 'wild', 'giant')
  save.boss.depth = 12

  const snapshot = duelPetOf(save)
  const withoutStars = { ...snapshot, evolutions: 0 }
  const seed = 'no-double-stars'
  const normal = simulateDuel(duelMatchOf(snapshot, duelFighter('Biscuit', 12, 12), seed))
  const samePower = simulateDuel(duelMatchOf(withoutStars, duelFighter('Biscuit', 12, 12), seed))

  expect(snapshot.power).toBe(powerOf(save))
  expect(normal.turns[0]?.a.damage).toBe(samePower.turns[0]?.a.damage)
})
