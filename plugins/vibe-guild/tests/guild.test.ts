import { expect, test } from 'claude-code/testing'

import { battleOf, rivalOf } from '../hooks/guild/battle'
import { beats, classOfAction, leanOf } from '../hooks/guild/classes'
import { applyTurn, chooseClass, discardCharm, equipCharm, heroPowerOf } from '../hooks/guild/engine'
import { activePower, activeTie, activeXp, charmEffectText, charmOf } from '../hooks/guild/loot'
import { decodePostcard, encodePostcard, postcardOf, shareUrlOf } from '../hooks/guild/postcard'
import { defaultSave, mergeSaves, normalizeSave, isLevelReady } from '../hooks/guild/save'
import { optionsOf } from '../hooks/guild/settings'
import type { Action, ActionKind } from '../hooks/guild/types'

const AT = 1_700_000_000_000

function deed(kind: ActionKind, seed: string = kind, at: number = AT): Action {
  return { kind, tool: 'Edit', lines: 0, at, seed }
}

test('the class triangle runs Warrior > Rogue > Mage > Warrior', () => {
  expect(beats('Warrior', 'Rogue')).toBe(true)
  expect(beats('Rogue', 'Mage')).toBe(true)
  expect(beats('Mage', 'Warrior')).toBe(true)
  expect(beats('Rogue', 'Warrior')).toBe(false)
  expect(beats('Mage', 'Rogue')).toBe(false)
  expect(beats('Warrior', 'Mage')).toBe(false)
})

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
  expect(['common', 'rare', 'epic']).toContain(first.rarity)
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

test('a class edge, the lean and a matching charm all add to the hero', () => {
  const save = defaultSave(AT)
  save.hero.className = 'Warrior'
  save.hero.power = 10
  save.hero.charm = { id: 'c', name: 'Test Blade', className: 'Warrior', rarity: 'rare', power: 2, xp: 0, tie: false }

  const battle = battleOf(save.hero, 'Warrior', 'seed')
  expect(battle.heroPower).toBeGreaterThanOrEqual(13)
  expect(heroPowerOf(save)).toBe(12)
})

test('a Rogue wins an exact tie; another class does not', () => {
  const rival = rivalOf('tie-seed', 0)

  function tiedHero(className: 'Warrior' | 'Rogue' | 'Mage') {
    const hero = defaultSave(AT).hero
    hero.className = className
    hero.power = rival.power + (beats(rival.className, className) ? 3 : 0) - (beats(className, rival.className) ? 3 : 0)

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
  save.hero.charm = { id: 'c', name: 'Test Blade', className: 'Mage', rarity: 'common', power: 1, xp: 0, tie: false }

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
  }

  const card = postcardOf(save, optionsOf({ keeperName: 'Tolga' }), 'repo')
  const code = encodePostcard(card)

  expect(decodePostcard(code)).toEqual(card)
  expect(shareUrlOf(code, 'https://example.test/card.html')).toBe(`https://example.test/card.html?d=${code}`)
  expect(decodePostcard('nope')).toBeNull()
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
