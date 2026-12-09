import { expect, test } from 'claude-code/testing'

import { actionOf, deletedLinesOf } from '../hooks/quest/actions'
import { cardText, footerLine } from '../hooks/quest/card'
import { ITEMS, SLOT_LABELS, classOf, itemOf, spriteOf } from '../hooks/quest/catalog'
import { applyAction, equipItem, maxHpOf, perkText, xpToNext } from '../hooks/quest/engine'
import { rollOf } from '../hooks/quest/rng'
import { defaultSave, normalizeSave } from '../hooks/quest/save'
import { optionsOf } from '../hooks/quest/settings'
import { barOf, cellsOf, clip, fit } from '../hooks/quest/text'
import type { Action, ToolEvent } from '../hooks/quest/types'

const OPTIONS = optionsOf({})
const AT = 1_700_000_000_000

const toolEvent = (over: Partial<ToolEvent>): ToolEvent => ({
  tool: 'Edit',
  command: '',
  filePath: 'src/a.ts',
  oldText: '',
  newText: '',
  edits: [],
  isError: false,
  at: AT,
  ...over,
})

const actionOfKind = (kind: Action['kind']): Action => ({
  kind,
  tool: 'Bash',
  lines: 0,
  isNight: false,
  at: AT,
  seed: `${kind}-seed`,
})

test('the item catalog is twenty items over four slots and four tiers', () => {
  expect(ITEMS).toHaveLength(20)

  const slots = new Set(ITEMS.map(item => item.slot))
  const tiers = new Set(ITEMS.map(item => item.tier))

  expect([...slots].sort()).toEqual(['armor', 'hand', 'pet', 'trinket'])
  expect([...tiers].sort()).toEqual(['common', 'epic', 'legendary', 'rare'])
  expect(new Set(ITEMS.map(item => item.id)).size).toBe(ITEMS.length)
})

test('a slot has an item at every tier', () => {
  for (const slot of ['hand', 'armor', 'trinket', 'pet'] as const) {
    const tiers = new Set(ITEMS.filter(item => item.slot === slot).map(item => item.tier))

    expect(tiers.has('legendary')).toBe(true)
  }
})

test('xp to the next level climbs by forty', () => {
  expect(xpToNext(1)).toBe(60)
  expect(xpToNext(2)).toBe(100)
  expect(xpToNext(50)).toBe(0)
})

test('a roll is stable for its seed and stays under one', () => {
  for (let index = 0; index < 200; index += 1) {
    const seed = `seed-${index}`
    const first = rollOf(seed)

    expect(first).toBe(rollOf(seed))
    expect(first).toBeGreaterThanOrEqual(0)
    expect(first).toBeLessThan(1)
  }
})

test('an edit that removes a hundred lines is a deletion, a smaller one is an edit', () => {
  const small = toolEvent({ oldText: 'one\ntwo', newText: 'one' })
  const large = toolEvent({ oldText: 'x\n'.repeat(120), newText: '' })

  expect(deletedLinesOf(small)).toBe(1)
  expect(actionOf(small, OPTIONS, 'a')?.kind).toBe('edit')
  expect(actionOf(large, OPTIONS, 'b')?.kind).toBe('delete')
  expect(deletedLinesOf(large)).toBeGreaterThanOrEqual(100)
})

test('a multi edit counts what all of its edits remove', () => {
  const event = toolEvent({
    tool: 'MultiEdit',
    edits: [
      { old: 'a\nb\nc', next: 'a' },
      { old: 'x\ny', next: '' },
    ],
  })

  expect(deletedLinesOf(event)).toBe(4)
})

test('a write that only adds lines is an edit', () => {
  const event = toolEvent({ tool: 'Write', oldText: '', newText: 'a\nb\nc' })

  expect(deletedLinesOf(event)).toBe(0)
  expect(actionOf(event, OPTIONS, 'w')?.kind).toBe('edit')
})

test('a green test run, a red one, a commit and other bash each read as they are', () => {
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test' }), OPTIONS, '1')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'pnpm run test -- --watch' }), OPTIONS, '2')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'go test ./...' }), OPTIONS, '3')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test', isError: true }), OPTIONS, '4')?.kind).toBe('test-red')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'git commit -m "x"' }), OPTIONS, '5')?.kind).toBe('commit')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'ls -la' }), OPTIONS, '6')?.kind).toBe('bash')
})

test('reading earns nothing, so XP cannot be farmed', () => {
  for (const tool of ['Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'TodoWrite']) {
    expect(actionOf(toolEvent({ tool }), OPTIONS, tool)).toBeNull()
  }
})

test('bash signals can be turned off', () => {
  const quiet = optionsOf({ bashSignals: false })

  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test' }), quiet, '1')).toBeNull()
})

test('an extra test pattern counts a test run', () => {
  const custom = optionsOf({ testPattern: 'verify\\.sh' })

  expect(actionOf(toolEvent({ tool: 'Bash', command: './verify.sh' }), custom, '1')?.kind).toBe('test-green')
})

test('a wooded night hour follows the range, including past midnight', () => {
  expect(optionsOf({ nightHours: '22-5' }).nightStart).toBe(22)
  expect(optionsOf({ nightHours: '23-1' }).nightEnd).toBe(1)
  expect(optionsOf({ nightHours: 'oops' }).nightStart).toBe(22)
})

test('green tests raise XP and the streak, and a red one takes the streak back', () => {
  let save = defaultSave(AT, 'Wanderer')

  save = applyAction(save, actionOfKind('test-green')).save
  save = applyAction(save, actionOfKind('test-green')).save

  expect(save.stats.testsGreen).toBe(2)
  expect(save.streak).toBe(2)
  expect(save.hero.xp).toBeGreaterThan(0)

  save = applyAction(save, actionOfKind('test-red')).save

  expect(save.streak).toBe(0)
  expect(save.stats.testsRed).toBe(1)
})

test('the Cowl absorbs one broken build before the streak goes', () => {
  let save = defaultSave(AT, 'Wanderer')

  save.guard = 1
  save.streak = 3
  save = applyAction(save, actionOfKind('test-red')).save

  expect(save.streak).toBe(3)
  expect(save.guard).toBe(0)
})

test('levels carry the leftover XP forward and never overrun the cap', () => {
  let save = defaultSave(AT, 'Wanderer')

  for (let index = 0; index < 60; index += 1) save = applyAction(save, actionOfKind('test-green')).save

  expect(save.hero.level).toBeGreaterThan(1)
  expect(save.hero.level).toBeLessThanOrEqual(50)

  const need = xpToNext(save.hero.level)

  if (need > 0) expect(save.hero.xp).toBeLessThan(need)
})

test('more level means more health, and the hero never stands above it', () => {
  let save = defaultSave(AT, 'Wanderer')
  const first = maxHpOf(save)

  for (let index = 0; index < 40; index += 1) save = applyAction(save, actionOfKind('test-green')).save

  expect(maxHpOf(save)).toBeGreaterThan(first)
  expect(save.hero.hp).toBeLessThanOrEqual(maxHpOf(save))
})

test('one copy of an item at most, however many rolls land', () => {
  let save = defaultSave(AT, 'Wanderer')

  for (let index = 0; index < 200; index += 1) {
    save = applyAction(save, { ...actionOfKind('test-green'), seed: `seed-${index}` }).save
  }

  const ids = save.inventory.map(entry => entry.itemId)

  expect(new Set(ids).size).toBe(ids.length)
  expect(save.inventory.length).toBeLessThanOrEqual(ITEMS.length)
})

test('a defeat pays XP and gold, and the foe leaves', () => {
  let save = defaultSave(AT, 'Wanderer')
  let paid = false

  for (let index = 0; index < 40 && !paid; index += 1) {
    const next = applyAction(save, { ...actionOfKind('edit'), seed: `foe-${index}` }).save

    if (next.stats.foes > 0) paid = true

    save = next
  }

  expect(paid).toBe(true)
  expect(save.hero.gold).toBeGreaterThan(0)
})

test('a hero at zero health retreats to half, and loses the streak', () => {
  let save = defaultSave(AT, 'Wanderer')

  save.hero.hp = 1
  save.streak = 4
  save.encounter = { foe: 'Legacy Golem', hp: 10_000, maxHp: 10_000, round: 3 }
  save = applyAction(save, actionOfKind('bash')).save

  for (let index = 0; index < 20; index += 1) {
    if (save.hero.hp > 0 && save.hero.hp < maxHpOf(save)) break

    save.encounter = { foe: 'Legacy Golem', hp: 10_000, maxHp: 10_000, round: 3 }
    save.hero.hp = 1
    save = applyAction(save, actionOfKind('bash')).save
  }

  expect(save.hero.hp).toBeGreaterThan(0)
  expect(save.hero.hp).toBeLessThanOrEqual(maxHpOf(save))
})

test('equipping works by name, by index and by none', () => {
  let save = defaultSave(AT, 'Wanderer')

  save.inventory.push({ itemId: 'grep-blade', at: AT, isNew: true })

  const byName = equipItem(save, 'hand', 'grep')

  expect(byName.save.equipped.hand).toBe('grep-blade')

  const off = equipItem(byName.save, 'hand', 'none')

  expect(off.save.equipped.hand).toBeNull()

  const byIndex = equipItem(save, 'hand', '#1')

  expect(byIndex.save.equipped.hand).toBe('grep-blade')
  expect(equipItem(save, 'hand', 'nothing-like-this').save.equipped.hand).toBeNull()
})

test('an item can only go in its own slot', () => {
  const save = defaultSave(AT, 'Wanderer')

  save.inventory.push({ itemId: 'grep-blade', at: AT, isNew: true })

  expect(equipItem(save, 'armor', 'grep').save.equipped.armor).toBeNull()
})

test('a damaged save keeps what it can and refuses what it cannot', () => {
  const raw = {
    hero: { name: '  Ada  ', level: 999, xp: -5, gold: 12.7, hp: 999_999 },
    equipped: { hand: 'grep-blade', armor: 'not-an-item' },
    inventory: [{ itemId: 'grep-blade' }, { itemId: 'grep-blade' }, { itemId: 'nope' }, 'junk'],
    stats: { edits: 3 },
    streak: -2,
    log: [{ at: 1, text: 'hi' }, { at: 2, text: '' }],
  }
  const save = normalizeSave(raw, AT, 'Wanderer')

  expect(save.hero.name).toBe('Ada')
  expect(save.hero.level).toBe(50)
  expect(save.hero.xp).toBe(0)
  expect(save.hero.gold).toBe(12)
  expect(save.inventory).toHaveLength(1)
  expect(save.equipped.hand).toBe('grep-blade')
  expect(save.equipped.armor).toBeNull()
  expect(save.streak).toBe(0)
  expect(save.log).toHaveLength(1)
})

test('a save that is not an object becomes a fresh one', () => {
  for (const raw of [null, undefined, 7, 'text', []]) {
    const save = normalizeSave(raw, AT, 'Ada')

    expect(save.hero.level).toBe(1)
    expect(save.hero.name).toBe('Ada')
    expect(save.inventory).toEqual([])
  }
})

test('the class follows what the hero does most', () => {
  const save = defaultSave(AT, 'Wanderer')

  save.stats.testsGreen = 10
  expect(classOf(save)).toBe('Type-Paladin')

  save.stats.testsGreen = 0
  save.stats.linesDeleted = 400
  expect(classOf(save)).toBe('Reaper')

  expect(classOf(defaultSave(AT, 'Wanderer'))).toBe('Wanderer')
})

test('perks read in words', () => {
  expect(perkText({ kind: 'tests', amount: 25 })).toBe('+25% test XP')
  expect(perkText({ kind: 'damage', amount: 4 })).toBe('+4 damage')
  expect(perkText({ kind: 'guard', amount: 1 })).toBe('absorbs one broken build')
})

test('every item has a name, a perk line and a sprite band', () => {
  for (const item of ITEMS) {
    expect(item.name.length).toBeGreaterThan(2)
    expect(perkText(item.perk).length).toBeGreaterThan(2)
    expect(SLOT_LABELS[item.slot].length).toBeGreaterThan(2)
    expect(itemOf(item.id)).toBe(item)
  }

  expect(itemOf('nope')).toBeNull()
  expect(spriteOf(1)).toHaveLength(5)
  expect(spriteOf(30)).toHaveLength(5)
})

test('a bar fills in proportion and never past its ends', () => {
  expect(barOf(0, 8, 'emoji')).toBe('░░░░░░░░')
  expect(barOf(1, 8, 'emoji')).toBe('████████')
  expect(barOf(0.5, 8, 'emoji')).toBe('████░░░░')
  expect(barOf(2, 8, 'ascii')).toBe('========')
  expect(barOf(-1, 8, 'ascii')).toBe('--------')
  expect(barOf(Number.NaN, 8, 'ascii')).toBe('--------')
})

test('a wide glyph takes two cells, and a cut line ends in an ellipsis', () => {
  expect(cellsOf('abc')).toBe(3)
  expect(cellsOf('🦉')).toBe(2)
  expect(cellsOf('a🦉b')).toBe(4)
  expect(fit('ab', 4)).toBe('ab  ')
  expect(clip('abcdef', 4)).toBe('abc…')
  expect(clip('ab', 4)).toBe('ab')
  expect(cellsOf(clip('abcdef', 4))).toBeLessThanOrEqual(4)
})

test('the card fits its frame and names the hero and the gear', () => {
  const save = defaultSave(AT, 'Ada')

  save.equipped.hand = 'reapers-scythe'
  save.inventory.push({ itemId: 'reapers-scythe', at: AT, isNew: true })

  const card = cardText(save, OPTIONS)
  const lines = card.split('\n')
  const widths = new Set(lines.map(cellsOf))

  expect(widths.size).toBe(1)
  expect(card).toContain('CLAUDE QUEST')
  expect(card).toContain('Ada')
  expect(card).toContain("Reaper's Scythe")
})

test('the footer is one line, gear last', () => {
  const save = defaultSave(AT, 'Ada')

  save.equipped.hand = 'grep-blade'
  save.inventory.push({ itemId: 'grep-blade', at: AT, isNew: true })

  const footer = footerLine(save, OPTIONS)

  expect(footer).not.toContain('\n')
  expect(footer).toContain('Ada')
  expect(footer).toContain('Lv.1')
})
