import { expect, test } from 'claude-code/testing'

import { abilityForBase, abilityOf } from '../hooks/pets/abilities'
import { strikeOf } from '../hooks/pets/battle'
import { BOSS_LIMIT, bossGlyph, bossHpOf, bossOf } from '../hooks/pets/boss'
import { cardText, footerLine } from '../hooks/pets/card'
import { applyTurn, changeSpecies, discardCharm, equipCharm, namePet, powerOf } from '../hooks/pets/engine'
import {
  activeLuck,
  activePower,
  activeXp,
  chanceText,
  charmEffectText,
  charmOf,
  charmVerdictOf,
  charmVerdictText,
  oneInText,
  styleOf,
} from '../hooks/pets/loot'
import { RETURN_AFTER_MS, greetingOf, momentTextOf, momentToneOf } from '../hooks/pets/moments'
import { PET_LOOK, cleanPetName, nextStageAt, petGlyph, petTitle, petTitleOf, stageOf, workXpOf } from '../hooks/pets/pet'
import { decodePostcard, encodePostcard, postcardOf, shareUrlOf } from '../hooks/pets/postcard'
import { hitTextOf, isTriple, reelFrame } from '../hooks/pets/reels'
import { defaultSave, mergeSaves, normalizeSave } from '../hooks/pets/save'
import { charmTrophyText } from '../hooks/pets/trophy'
import { optionsOf } from '../hooks/pets/settings'
import type { Action, ActionKind, Charm, CharmAbilityId, CharmStyle } from '../hooks/pets/types'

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
): Charm {
  return { id: 'test', name: 'Test Charm', style, ability, rarity: 'rare', power, xp, luck, dropChance: 0.25 }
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

test('a work turn adds XP and attacks the boss', () => {
  const save = defaultSave(AT)
  save.pet.xp = 9
  const seed = seedWithReels('turn', reels => reels.some(Boolean))
  const result = applyTurn(save, [deed('commit')], seed, AT + 1)

  expect(result).not.toBeNull()
  expect(result?.strike.xp).toBe(3)
  expect(result?.strike.damage).toBeGreaterThan(0)
  expect(result?.save.boss.hp).toBeLessThan(result!.save.boss.maxHp)
  expect(result?.save.pet.level).toBe(2)
  expect(result?.save.pet.power).toBe(6)
  expect(result?.save.pet.xp).toBe(2)
  expect(result?.save.pet.threshold).toBe(15)
  expect(result?.strike.leveled).toBe(true)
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

test('a boss escapes after eight rolls without a drop', () => {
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

test('an evolution adds a bonus power step', () => {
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
  expect(result?.strike.moment?.kind).toBe('evolve')
})

test('the first turn against an escaped boss is a rematch', () => {
  const save = defaultSave(AT)
  save.boss = { ...bossOf(3), retry: true }
  let seed = ''

  for (let index = 0; index < 200 && seed === ''; index += 1) {
    if (!isTriple(strikeOf(save.pet, null, `rematch-${index}`).reels)) seed = `rematch-${index}`
  }

  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.moment?.kind).toBe('rematch')
  expect(result?.save.boss.retry).toBe(false)
})

test('an alive boss in range of one hit gets the finish moment', () => {
  const save = defaultSave(AT)
  save.boss.maxHp = save.pet.power + 1
  save.boss.hp = save.boss.maxHp
  const seed = seedWithReels('finish', reels => reels.filter(Boolean).length === 1)
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.moment?.kind).toBe('finish')
  expect(result?.save.boss.hp).toBe(1)
})

test('a six-XP turn gets the full-turn moment', () => {
  const save = defaultSave(AT)
  save.boss.maxHp = 1_000
  save.boss.hp = 1_000
  let seed = ''

  for (let index = 0; index < 200 && seed === ''; index += 1) {
    if (!isTriple(strikeOf(save.pet, null, `full-${index}`).reels)) seed = `full-${index}`
  }

  const result = applyTurn(save, [deed('edit'), deed('test-green'), deed('commit')], seed, AT + 1)

  expect(result?.strike.xp).toBe(6)
  expect(result?.strike.moment?.kind).toBe('full-turn')
})

test('a triple gets the triple moment', () => {
  const save = defaultSave(AT)
  save.boss.maxHp = 1_000
  save.boss.hp = 1_000
  let seed = ''

  for (let index = 0; index < 500 && seed === ''; index += 1) {
    if (isTriple(strikeOf(save.pet, null, `triple-moment-${index}`).reels)) seed = `triple-moment-${index}`
  }

  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.moment?.kind).toBe('triple')
})

test('moments use one line of copy', () => {
  expect(momentTextOf({
    kind: 'boss-down',
    boss: 'The Dust Bunny',
    nextBoss: 'The Sock Goblin',
    elite: false,
    depth: 2,
    mythic: null,
  })).toBe('BOSS DOWN · The Dust Bunny · next: The Sock Goblin')
  expect(momentTextOf({
    kind: 'boss-down',
    boss: 'The Paper Bag',
    nextBoss: 'The Thunder Cat',
    elite: true,
    depth: 6,
    mythic: 'Gilded Iron Collar of the Tide',
  })).toContain('MYTHIC!')
  expect(momentTextOf({ kind: 'escape', boss: 'The Dust Bunny' })).toBe('BOSS ESCAPED · The Dust Bunny · rematch')
  expect(momentTextOf({ kind: 'evolve', stage: 'adult' })).toBe('EVOLVED · ADULT')
  expect(momentTextOf({ kind: 'triple' })).toBe('✦✦✦ TRIPLE! ✦✦✦')
  expect(momentTextOf({ kind: 'finish', hp: 2 })).toBe('FINISH IT · 2 HP left')
  expect(momentTextOf({ kind: 'rematch', boss: 'The Dust Bunny' })).toBe('REMATCH · The Dust Bunny')
  expect(momentTextOf({ kind: 'full-turn', xp: 6 })).toBe('BIG TURN · +6 XP')
  expect(momentToneOf({ kind: 'triple' })).toBe('warning')
  expect(momentToneOf({ kind: 'full-turn', xp: 6 })).toBe('success')
})

test('the charm verdict is strict about upgrades and sidegrades', () => {
  const base = charmWith('heavy', 2, 1, 0.05)

  expect(charmVerdictOf(base, null)).toBe('first')
  expect(charmVerdictOf(charmWith('heavy', 3, 1, 0.05), base)).toBe('upgrade')
  expect(charmVerdictOf(charmWith('heavy', 1, 1, 0.05), base)).toBe('downgrade')
  expect(charmVerdictOf(charmWith('heavy', 3, 0, 0.05), base)).toBe('sidegrade')
  expect(charmVerdictOf(charmWith('heavy', 2, 1, 0.05), base)).toBe('same')
  expect(charmVerdictText(charmWith('heavy', 3, 1, 0.1), base)).toBe('UPGRADE · +1 power · +5% odds')
  expect(charmVerdictText(charmWith('heavy', 2, 1, 0.05, 'jingle'), base)).toBe('NEW ABILITY · Jingle')
  expect(charmVerdictText(charmWith('heavy', 3, 1, 0.05, 'jingle'), base)).toBe('NEW ABILITY · Jingle · +1 power')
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

test('equipping or discarding clears the pending charm', () => {
  const drop = charmWith('wild', 2, 1, 0.05)
  const save = defaultSave(AT)
  save.pendingCharm = drop

  const equipped = equipCharm(save, drop, AT + 1)
  expect(equipped.charm).toEqual(drop)
  expect(equipped.pendingCharm).toBeNull()
  expect(powerOf(equipped)).toBe(equipped.pet.power + 2)

  expect(discardCharm(save, AT + 2).pendingCharm).toBeNull()
})

test('charm XP adds to the work XP', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('precise', 0, 2)
  const result = applyTurn(save, [deed('edit')], 'charm-xp', AT + 1)

  expect(result?.strike.xp).toBe(1)
  expect(result?.save.pet.xp).toBe(3)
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
  expect(abilityForBase('Bell')).toBe('jingle')
  expect(abilityForBase('Toy')).toBe('fetch')
  expect(abilityForBase('Treat')).toBe('snack')
  expect(abilityForBase('Feather')).toBe('tease')
  expect(abilityForBase('Tag')).toBe('mark')
  expect(abilityForBase('Medallion')).toBe('lucky')
  expect(abilityForBase('Bandana')).toBe('wild')
  expect(abilityOf('jingle').name).toBe('Jingle')
  expect(abilityOf('jingle').rule).toBe('triples deal 4x')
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
  expect(attack.note).toBe('CHARM: blank rerolled')
})

test('guard stops a miss from advancing the escape counter', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'guard')
  save.boss.hits = BOSS_LIMIT - 1
  const seed = seedWithReels('guard-miss', reels => reels.every(hit => !hit))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.note).toBe('CHARM: escape held')
  expect(result?.save.boss.hits).toBe(BOSS_LIMIT - 1)
  expect(result?.save.boss.retry).toBe(false)
})

test('snack gives +2 XP on a miss', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'snack')
  const seed = seedWithReels('snack-miss', reels => reels.every(hit => !hit))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.damage).toBe(0)
  expect(result?.strike.xp).toBe(3)
  expect(result?.strike.note).toBe('CHARM: +2 XP')
  expect(result?.save.pet.xp).toBe(3)
})

test('lucky buys one extra roll after a triple', () => {
  const save = defaultSave(AT)
  save.charm = charmWith('heavy', 0, 0, 0, 'lucky')
  save.boss.hits = BOSS_LIMIT - 1
  const seed = seedWithReels('lucky-triple', reels => isTriple(reels))
  const result = applyTurn(save, [deed('edit')], seed, AT + 1)

  expect(result?.strike.note).toBe('CHARM: +1 roll')
  expect(result?.save.boss.hits).toBe(BOSS_LIMIT - 1)
  expect(result?.save.boss.retry).toBe(false)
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

test('a mythic carries the rarity chance and one-in-N line', () => {
  const charm = charmOf('mythic-6950:charm')

  expect(charm.rarity).toBe('mythic')
  expect(charm.dropChance).toBe(0.00007)
  expect(chanceText(charm.dropChance)).toBe('0.007%')
  expect(oneInText(charm.dropChance)).toBe('1 in 14,286')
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

  const save = changeSpecies(defaultSave(AT), 'owl', AT + 1)
  expect(save.pet.species).toBe('owl')
  expect(PET_LOOK.owl.glyph).toBe('🦉')
})

test('every boss has a face in emoji and ascii', () => {
  expect(bossGlyph('The Dust Bunny')).toBe('🐇')
  expect(bossGlyph('The Dust Bunny', true)).toBe('(\\/)')
  expect(bossGlyph('The Unknown Boss')).toBe('❓')
  expect(bossGlyph('The Unknown Boss', true)).toBe('[?]')
})

test('the rolls draw as one slot window', () => {
  expect(reelFrame('heavy', [true, false, true])).toBe('[⚔│·│⚔]')
  expect(reelFrame(null, [true, false, false], true)).toBe('[*|.|.]')
  expect(hitTextOf([true, false, false], 9)).toBe('HIT 9')
  expect(hitTextOf([false, false, false], 0)).toBe('MISS')
})

test('three hits make a triple', () => {
  expect(isTriple([true, true, true])).toBe(true)
  expect(isTriple([true, true, false])).toBe(false)
  expect(isTriple([false, false, false])).toBe(false)
})

test('the charm trophy frames a drop and an empty slot', () => {
  const trophy = charmTrophyText(charmWith('heavy', 2, 0, 0.1), 40, true)

  expect(trophy).toContain('RARE')
  expect(trophy).toContain('SWORD SYMBOL')
  expect(trophy).toContain('Test Charm')
  expect(trophy.split('\n').every(line => line.length === 40)).toBe(true)
  expect(charmTrophyText(null, 40, true)).toContain('EMPTY CHARM SLOT')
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
      charm: { name: 'Old Charm', style: 'precise', rarity: 'epic', power: 2, luck: 0.1 },
      pendingCharm: { name: 'Waiting', style: 'wild', rarity: 'rare', power: 1 },
      boss: { depth: 3, hp: 10, maxHp: 30, elite: false },
      createdAt: 1,
      updatedAt: 2,
    },
    AT,
  )

  expect(restored.pet.species).toBe('owl')
  expect(restored.pet.name).toBe('Mochi')
  expect(restored.pet.level).toBe(6)
  expect(restored.charm?.style).toBe('precise')
  expect(restored.charm?.ability).toBe('lucky')
  expect(restored.pendingCharm?.name).toBe('Waiting')
  expect(restored.boss.depth).toBe(3)
  expect(restored.boss.hp).toBe(10)
  expect(restored.boss.maxHp).toBe(30)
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

test('a pets postcard round-trips the pet, boss and charm', () => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.pet.level = 4
  save.pet.xp = 6
  save.boss.depth = 3
  save.charm = charmWith('wild', 2, 0, 0.1)
  save.charm.name = 'Stormy Copper Bell of the Tide'

  const card = postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const code = encodePostcard(card)

  expect(card.v).toBe(2)
  expect(card.nm).toBe('Mochi')
  expect(card.bn).toBe('The Dust Bunny')
  expect(card.bg).toBe('🐇')
  expect(card.pwr).toBe(6)
  expect(decodePostcard(code)).toEqual(card)
  expect(shareUrlOf(code, 'https://example.test/card.html')).toBe(`https://example.test/card.html?d=${code}`)
  expect(decodePostcard('nope')).toBeNull()
})

test('the ASCII card and footer name the pet, boss and charm', () => {
  const save = defaultSave(AT)
  save.pet.level = 4
  save.boss.depth = 6
  save.charm = charmWith('heavy', 2, 0, 0.1)
  save.charm.name = 'Gilded Iron Collar of the Tide'
  save.charm.rarity = 'mythic'
  save.charm.dropChance = 0.00007

  const card = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const footer = footerLine(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(card).toMatch(/PET\s+Fox/)
  expect(card).toMatch(/BOSS\s+6/)
  expect(card).toContain('The Dust Bunny')
  expect(card).toContain('[MYTHIC]')
  expect(card).toContain('sword')
  expect(card).toContain('rarity 0.007%')
  expect(footer).toContain('Fox Lv.4')
  expect(footer).toContain('Boss 6')
})

test('boss HP scales by depth and every fifth boss is elite', () => {
  expect(bossHpOf(1, false)).toBe(24)
  expect(bossHpOf(5, true)).toBeGreaterThan(bossHpOf(5, false))
  expect(bossOf(5).elite).toBe(true)
  expect(bossOf(4).elite).toBe(false)
  expect(bossOf(1).hp).toBe(bossOf(1).maxHp)
})
