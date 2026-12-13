import { expect, test } from 'claude-code/testing'

import { battleOf, rivalOf } from '../hooks/guild/battle'
import { cardText } from '../hooks/guild/card'
import { classOfAction, leanOf, CLASS_ORDER } from '../hooks/guild/classes'
import { applyTurn, chooseClass, discardCharm, equipCharm, heroPowerOf } from '../hooks/guild/engine'
import { activeLuck, activePower, activeTie, activeXp, chanceText, charmEffectText, charmOf, oneInText } from '../hooks/guild/loot'
import { decodePostcard, encodePostcard, postcardOf, shareUrlOf } from '../hooks/guild/postcard'
import { reelText } from '../hooks/guild/reels'
import { defaultSave, mergeSaves, normalizeSave, isLevelReady } from '../hooks/guild/save'
import { optionsOf } from '../hooks/guild/settings'
import type { Action, ActionKind } from '../hooks/guild/types'

const AT = 1_700_000_000_000

function deed(kind: ActionKind, seed: string = kind, at: number = AT): Action {
  return { kind, tool: 'Edit', lines: 0, at, seed }
}

test('the work lean maps commits, tests and edits to the three classes', () => {
  expect(classOfAction('commit')).toBe('Warrior')
  expect(classOfAction('delete')).toBe('Warrior')
  expect(classOfAction('test-green')).toBe('Rogue')
  expect(classOfAction('edit')).toBe('Mage')
  expect(classOfAction('test-red')).toBeNull()
  expect(classOfAction('bash')).toBeNull()

  expect(leanOf([deed('commit'), deed('commit'), deed('test-green')])).toBe('Warrior')
  expect(leanOf([deed('edit'), deed('test-green'), deed('test-green')])).toBe('Rogue')
  expect(leanOf([deed('edit')])).toBe('Mage')
  expect(leanOf([deed('test-red'), deed('bash')])).toBeNull()
})

test('a tie in the work lean goes to the latest earning action', () => {
  expect(leanOf([deed('commit', 'a', 1), deed('edit', 'b', 2)])).toBe('Mage')
  expect(leanOf([deed('edit', 'a', 1), deed('commit', 'b', 2)])).toBe('Warrior')
})

test('charms are procedural, deterministic and class-specific', () => {
  const first = charmOf('turn:charm')
  const second = charmOf('turn:charm')

  expect(first).toEqual(second)
  expect(first.name.length).toBeGreaterThan(8)
  expect(['Warrior', 'Rogue', 'Mage']).toContain(first.className)
  expect(['common', 'rare', 'epic', 'mythic']).toContain(first.rarity)
  expect(first.dropChance).toBeGreaterThan(0)
  expect(charmEffectText(first).length).toBeGreaterThan(0)
  expect(activePower(first, first.className)).toBe(first.power)
  expect(activePower(first, first.className === 'Warrior' ? 'Mage' : 'Warrior')).toBe(0)
  expect(activeXp(first, first.className)).toBe(first.xp)
  expect(activeTie(first, first.className)).toBe(first.tie)
})

test('an elite drop is never common', () => {
  for (let index = 0; index < 20; index += 1) {
    const charm = charmOf(`elite-${index}:charm`, true)
    expect(charm.rarity).not.toBe('common')
  }
})

test('a mythic carries its real table chance for the flex line', () => {
  const charm = charmOf('mythic-6950:charm')

  expect(charm.rarity).toBe('mythic')
  expect(charm.dropChance).toBe(0.00007)
  expect(chanceText(charm.dropChance)).toBe('0.007%')
  expect(oneInText(charm.dropChance)).toBe('1 in 14,286')
  expect(charmEffectText(charm).length).toBeGreaterThan(0)
})

test('the omen reels are deterministic and the class rules are bounded', () => {
  const hero = defaultSave(AT).hero
  hero.className = 'Mage'
  hero.power = 10

  const first = battleOf(hero, null, 'reel-seed')
  const second = battleOf(hero, null, 'reel-seed')
  const hits = first.reels.filter(hit => hit).length

  expect(first.reels).toEqual(second.reels)
  expect(first.reels).toHaveLength(3)
  expect(first.reelBonus).toBe(hits)
  expect(first.hitChance).toBe(0.5)
  expect(reelText('Mage', first.reels)).toHaveLength(3)
})

test('Warrior doubles a triple', () => {
  let triple = null

  for (let index = 0; index < 500 && triple === null; index += 1) {
    const hero = defaultSave(AT).hero
    hero.className = 'Warrior'
    hero.power = 10

    const battle = battleOf(hero, null, `warrior:${index}`)

    if (battle.reels.every(Boolean)) triple = battle
  }

  expect(triple).not.toBeNull()
  expect(triple!.reelBonus).toBe(6)
  expect(triple!.note).toBe('TRIPLE x2')
})

test('Rogue rerolls one blank', () => {
  let reroll = null

  for (let index = 0; index < 100 && reroll === null; index += 1) {
    const hero = defaultSave(AT).hero
    hero.className = 'Rogue'
    hero.power = 10

    const battle = battleOf(hero, null, `rogue:${index}`)

    if (battle.note === 'REROLL') reroll = battle
  }

  expect(reroll).not.toBeNull()
  expect(reroll!.reelBonus).toBe(reroll!.reels.filter(hit => hit).length)
  expect(reroll!.note).toBe('REROLL')
})

test('Mage starts with a wild first reel', () => {
  const hero = defaultSave(AT).hero
  hero.className = 'Mage'
  hero.power = 10

  const battle = battleOf(hero, null, 'wild-seed')

  expect(battle.reels[0]).toBe(true)
  expect(battle.note).toBe('WILD')
  expect(battle.reelBonus).toBe(battle.reels.filter(hit => hit).length)
})

test('a matching luck charm raises the reel odds; a mismatch does not', () => {
  const hero = defaultSave(AT).hero
  hero.className = 'Rogue'
  hero.charm = { id: 'lucky', name: 'Lucky Dagger', className: 'Rogue', rarity: 'rare', power: 1, xp: 0, tie: false, luck: 0.15, dropChance: 0.35 }

  expect(activeLuck(hero.charm, 'Rogue')).toBe(0.15)
  expect(battleOf(hero, null, 'luck-seed').hitChance).toBe(0.65)

  hero.className = 'Mage'
  expect(activeLuck(hero.charm, 'Mage')).toBe(0)
  expect(battleOf(hero, null, 'luck-seed').hitChance).toBe(0.5)
})

test('Rogue charms turn a tie affix into reel luck', () => {
  let lucky = 0

  for (let index = 0; index < 500; index += 1) {
    const charm = charmOf(`rogue-tie-${index}:charm`)

    if (charm.className !== 'Rogue') continue
    expect(charm.tie).toBe(false)
    if (charm.luck > 0) lucky += 1
  }

  expect(lucky).toBeGreaterThan(0)

  const legacy = normalizeSave(
    {
      schemaVersion: 1,
      hero: {
        className: 'Rogue',
        charm: { name: 'Old Dagger', className: 'Rogue', rarity: 'rare', tie: true },
      },
    },
    AT,
  )

  expect(legacy.hero.charm?.tie).toBe(false)
  expect(legacy.hero.charm?.luck).toBe(0.1)
})

test('luck appears on some charms and is clamped by the save', () => {
  let lucky = null

  for (let index = 0; index < 400 && lucky === null; index += 1) {
    const charm = charmOf(`luck-${index}:charm`)

    if (charm.luck > 0) lucky = charm
  }

  expect(lucky).not.toBeNull()
  expect(charmEffectText(lucky!)).toContain('% reel odds')

  const raw = normalizeSave(
    {
      schemaVersion: 1,
      hero: {
        className: 'Mage',
        charm: { name: 'Clamped Orb', className: 'Mage', rarity: 'epic', luck: 9, dropChance: 0.00007 },
      },
    },
    AT,
  )

  expect(raw.hero.charm?.luck).toBe(0.25)
  expect(raw.hero.charm?.dropChance).toBe(0.00007)
})

test('the rival has a fixed guard instead of a hidden power roll', () => {
  expect(rivalOf('guard-seed', 0).power).toBe(8)
  expect(rivalOf('guard-seed', 5).power).toBe(22)
  expect(rivalOf('guard-seed', 5).elite).toBe(true)
})

test('the tuned reels stay in the target win band', () => {
  let wins = 0
  let battles = 0

  for (let level = 0; level < 16; level += 1) {
    for (let index = 0; index < 200; index += 1) {
      const save = defaultSave(AT)
      save.hero.level = level
      save.hero.power = 4 + level * 3
      save.hero.className = CLASS_ORDER[index % CLASS_ORDER.length] ?? 'Warrior'

      const battle = battleOf(save.hero, save.hero.className, `balance:${level}:${index}`)
      wins += battle.won ? 1 : 0
      battles += 1
    }
  }

  const rate = wins / battles

  expect(rate).toBeGreaterThan(0.6)
  expect(rate).toBeLessThan(0.78)
})

test('the lean and a matching charm add to the hero', () => {
  const save = defaultSave(AT)
  save.hero.className = 'Warrior'
  save.hero.power = 10
  save.hero.charm = { id: 'c', name: 'Test Blade', className: 'Warrior', rarity: 'rare', power: 2, xp: 0, tie: false, luck: 0, dropChance: 0.35 }

  const battle = battleOf(save.hero, 'Warrior', 'seed')
  expect(battle.heroPower).toBeGreaterThanOrEqual(13)
  expect(heroPowerOf(save)).toBe(12)
})

test('a Rogue wins an exact tie; another class does not', () => {
  const rival = rivalOf('tie-seed', 0)

  function tiedHero(className: 'Warrior' | 'Rogue' | 'Mage') {
    const probe = defaultSave(AT).hero
    probe.className = className
    probe.power = 1
    const reelBonus = battleOf(probe, null, 'tie-seed').reelBonus
    const hero = defaultSave(AT).hero
    hero.className = className
    hero.power = rival.power - reelBonus

    return hero
  }

  expect(battleOf(tiedHero('Rogue'), null, 'tie-seed').won).toBe(true)
  expect(battleOf(tiedHero('Warrior'), null, 'tie-seed').won).toBe(false)
})

test('a meaningful turn grants XP and never fires when the bar is full', () => {
  const save = defaultSave(AT)
  save.hero.power = 100
  const result = applyTurn(save, [deed('commit')], 'turn-1', AT + 1)

  expect(result).not.toBeNull()
  expect(result?.battle.won).toBe(true)
  expect(result?.save.hero.wins).toBe(1)
  expect(result?.save.hero.xp).toBe(2)

  const resting = applyTurn(defaultSave(AT), [deed('test-red')], 'turn-2', AT + 1)
  expect(resting).toBeNull()

  const full = defaultSave(AT)
  full.hero.xp = full.hero.threshold
  expect(isLevelReady(full)).toBe(true)
  expect(applyTurn(full, [deed('commit')], 'turn-3', AT + 1)).toBeNull()
})

test('a full bar turns into a class choice with the lean bonus', () => {
  const save = defaultSave(AT)
  save.hero.xp = save.hero.threshold
  save.hero.power = 10
  save.hero.charm = { id: 'c', name: 'Test Blade', className: 'Mage', rarity: 'common', power: 1, xp: 0, tie: false, luck: 0, dropChance: 0.5 }

  const next = chooseClass(save, 'Mage', 'Mage', AT + 1)

  expect(next.hero.className).toBe('Mage')
  expect(next.hero.level).toBe(1)
  expect(next.hero.power).toBe(13)
  expect(next.hero.xp).toBe(0)
  expect(next.hero.threshold).toBe(8)
  expect(next.hero.charm?.name).toBe('Test Blade')
})

test('equipping a charm replaces the old one and only matches its class', () => {
  const save = defaultSave(AT)
  const charm = charmOf('equip:charm')
  const equipped = equipCharm(save, charm, AT + 1)

  expect(equipped.hero.charm?.id).toBe(charm.id)
  expect(heroPowerOf(equipped)).toBe(
    equipped.hero.power + (charm.className === equipped.hero.className ? charm.power : 0),
  )

  const discarded = discardCharm(equipped, AT + 2)
  expect(discarded.hero.charm?.id).toBe(charm.id)
})

test('an elite battle guarantees a drop even on a loss', () => {
  const save = defaultSave(AT)
  save.hero.level = 5
  save.hero.power = 1
  const result = applyTurn(save, [deed('commit')], 'elite-turn', AT + 1)

  expect(result?.battle.rival.elite).toBe(true)
  expect(result?.drop).not.toBeNull()
})

test('a full bar always produces a drop when the pity is due', () => {
  const save = defaultSave(AT)
  save.hero.power = 100
  save.pity = 8
  const result = applyTurn(save, [deed('commit')], 'pity-turn', AT + 1)

  expect(result?.battle.won).toBe(true)
  expect(result?.drop).not.toBeNull()
  expect(result?.save.pity).toBe(0)
})

test('a pending drop and lean survive a reload and block another turn', () => {
  const save = defaultSave(AT)
  save.hero.power = 100
  save.pity = 8
  const result = applyTurn(save, [deed('commit')], 'pending-turn', AT + 1)

  expect(result).not.toBeNull()

  const next = result!.save
  expect(next.pendingCharm).toEqual(result!.drop)
  expect(next.pendingLean).toBe('Warrior')

  const restored = normalizeSave(JSON.parse(JSON.stringify(next)) as unknown, AT + 2)

  expect(restored.pendingCharm).toEqual(result!.drop)
  expect(restored.pendingLean).toBe('Warrior')
  expect(applyTurn(restored, [deed('commit')], 'blocked-turn', AT + 3)).toBeNull()

  const equipped = equipCharm(restored, restored.pendingCharm!, AT + 4)

  expect(equipped.pendingCharm).toBeNull()
  expect(discardCharm(restored, AT + 5).pendingCharm).toBeNull()
})

test('a save is normalized and a foreign schema starts fresh', () => {
  expect(normalizeSave(null, AT)).toEqual(defaultSave(AT))
  expect(normalizeSave({ schemaVersion: 99 }, AT)).toEqual(defaultSave(AT))

  const broken = normalizeSave({ schemaVersion: 1, hero: { className: 'Bard', power: 'x', level: -4 } }, AT)
  expect(broken.hero.className).toBe('Warrior')
  expect(broken.hero.power).toBe(4)
  expect(broken.hero.level).toBe(0)
})

test('a guild postcard round-trips the class, charm and record', () => {
  const save = defaultSave(AT)
  save.hero.className = 'Mage'
  save.hero.level = 3
  save.hero.power = 9
  save.hero.wins = 4
  save.hero.losses = 2
  save.hero.charm = {
    id: 'charm',
    name: 'Stormy Copper Staff of the Tide',
    className: 'Mage',
    rarity: 'rare',
    power: 2,
    xp: 0,
    tie: false,
    luck: 0,
    dropChance: 0.0005,
  }

  const card = postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const code = encodePostcard(card)

  expect(card.pwr).toBe(11)
  expect(card.ch?.d).toBe('0.05%')
  expect(decodePostcard(code)).toEqual(card)
  expect(shareUrlOf(code, 'https://example.test/card.html')).toBe(`https://example.test/card.html?d=${code}`)
  expect(decodePostcard('nope')).toBeNull()
})

test('the ASCII guild card prints the charm rarity chance', () => {
  const save = defaultSave(AT)
  save.hero.charm = {
    id: 'mythic',
    name: 'Gilded Iron Gauntlet of the Tide',
    className: 'Warrior',
    rarity: 'mythic',
    power: 2,
    xp: 2,
    tie: false,
    luck: 0.2,
    dropChance: 0.00007,
  }

  const text = cardText(save, optionsOf({ keeperName: 'Tolga' }), 'repo')

  expect(text).toMatch(/POWER\s+6/)
  expect(text).toContain('a triple pays double')
  expect(text).toContain('rarity 0.007%')
  expect(text).toContain('1 in 14,286 drops')
})

test('the further save wins a merge, and the record keeps the largest counts', () => {
  const local = defaultSave(AT)
  local.hero.level = 2
  local.hero.wins = 5
  local.updatedAt = AT + 5

  const remote = defaultSave(AT)
  remote.hero.level = 3
  remote.hero.wins = 2
  remote.updatedAt = AT + 6

  const merged = mergeSaves(local, remote)
  expect(merged.hero.level).toBe(3)
  expect(merged.hero.wins).toBe(5)
  expect(merged.updatedAt).toBe(AT + 6)
})

test('a merge does not resurrect an older pending charm', () => {
  const local = defaultSave(AT)
  local.hero.level = 2
  local.updatedAt = AT + 10

  const remote = defaultSave(AT)
  remote.pendingCharm = charmOf('merge:charm')
  remote.updatedAt = AT + 5

  expect(mergeSaves(local, remote).pendingCharm).toBeNull()

  const newer = defaultSave(AT)
  newer.pendingCharm = charmOf('merge:charm')
  newer.updatedAt = AT + 20

  expect(mergeSaves(local, newer).pendingCharm?.name).toBe(newer.pendingCharm?.name)
})
