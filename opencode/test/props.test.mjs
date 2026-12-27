import assert from 'node:assert/strict'

import * as fc from 'fast-check'

import * as core from './.build/core.mjs'

const AT = 1_700_000_000_000
const ABILITY_IDS = ['guard', 'jingle', 'fetch', 'snack', 'tease', 'mark', 'lucky', 'wild']
const BOON_IDS = ['fury', 'giant', 'bounty']

const safeName = fc
  .array(fc.stringMatching(/^[A-Za-z0-9]{1,10}$/), { minLength: 1, maxLength: 2 })
  .map(words => words.join(' '))
  .filter(value => value.length <= 20)
const species = fc.constantFrom('cat', 'fox', 'owl')
const charmArb = fc.record({
  name: safeName,
  style: fc.constantFrom('heavy', 'precise', 'wild'),
  ability: fc.constantFrom(...ABILITY_IDS),
  secondAbility: fc.constantFrom(null, ...ABILITY_IDS),
  boon: fc.constantFrom(null, ...BOON_IDS),
  rarity: fc.constantFrom('common', 'rare', 'epic', 'mythic'),
  tier: fc.integer({ min: 1, max: 20 }),
  luck: fc.constantFrom(0, 0.05, 0.1, 0.15, 0.25),
})
const petArb = fc.record({
  name: safeName,
  species,
  stage: fc.constantFrom('baby', 'young', 'adult', 'elder'),
  evolutions: fc.integer({ min: 0, max: 20 }),
  power: fc.integer({ min: 1, max: 100_000 }),
  depth: fc.integer({ min: 1, max: 1_000 }),
  charm: fc.option(charmArb, { nil: null }),
})

// Charms always follow the rarity rules and survive a code round-trip.
fc.assert(
  fc.property(fc.string({ maxLength: 60 }), fc.boolean(), fc.double({ min: 0, max: 0.25, noNaN: true }), (seed, guaranteed, luck) => {
    const key = seed === '' ? 'seed' : seed
    const charm = core.charmOf(key, guaranteed, luck)
    const abilities = core.charmAbilitiesOf(charm)
    const statCount = [charm.power > 0, charm.xp > 0, charm.luck > 0].filter(Boolean).length

    assert.ok(charm.name.length > 0)
    assert.deepEqual(core.charmOf(key, guaranteed, luck), charm)

    if (charm.rarity === 'common') {
      assert.equal(abilities.length, 1)
      assert.equal(statCount, 1)
      assert.equal(charm.boon, null)
    } else if (charm.rarity === 'rare') {
      assert.equal(abilities.length, 1)
      assert.equal(statCount, 2)
      assert.equal(charm.boon, null)
    } else if (charm.rarity === 'epic') {
      assert.equal(abilities.length, 2)
      assert.equal(statCount, 2)
      assert.notEqual(charm.secondAbility, charm.ability)
      assert.equal(charm.boon, null)
    } else {
      assert.equal(abilities.length, 2)
      assert.equal(statCount, 3)
      assert.notEqual(charm.secondAbility, charm.ability)
      assert.ok(BOON_IDS.includes(charm.boon))
    }

    if (guaranteed) assert.notEqual(charm.rarity, 'common')
    if (charm.boon === 'bounty') assert.equal(core.fuseValueOf(charm), core.fusePowerOf(charm.rarity) + 2)
    else assert.equal(core.fuseValueOf(charm), core.fusePowerOf(charm.rarity))
  }),
  { numRuns: 200 },
)

// Duel snapshots, matches and results stay valid for arbitrary pets.
fc.assert(
  fc.property(petArb, petArb, fc.stringMatching(/^[A-Za-z0-9:_-]{1,40}$/), (generatedA, generatedB, seed) => {
    const normalize = pet => JSON.parse(JSON.stringify({
      ...pet,
      charm: pet.charm === null
        ? null
        : { ...pet.charm, secondAbility: pet.charm.secondAbility === pet.charm.ability ? null : pet.charm.secondAbility },
    }))
    const a = normalize(generatedA)
    const b = normalize(generatedB)
    const cleanA = core.decodeDuel(core.encodeDuel(a))
    const cleanB = core.decodeDuel(core.encodeDuel(b))

    assert.deepEqual(cleanA, a)
    assert.deepEqual(cleanB, b)

    const match = { v: 1, a, b, seed }
    const decoded = core.decodeDuelMatch(core.encodeDuelMatch(match))

    assert.deepEqual(decoded, match)

    const result = core.simulateDuel(match)
    const again = core.simulateDuel(decoded)

    assert.deepEqual(again, result)
    assert.ok(result.turns.length >= 1 && result.turns.length <= core.DUEL_TURNS)
    assert.ok(result.hpA >= 0 && result.hpA <= result.boss.maxHp)
    assert.ok(result.hpB >= 0 && result.hpB <= result.boss.maxHp)
    assert.ok(['a', 'b', 'draw'].includes(result.winner))
    assert.ok(['kill', 'damage', 'draw'].includes(result.reason))

    if (a.name === b.name && a.species === b.species && a.evolutions === b.evolutions && a.power === b.power
      && a.depth === b.depth && JSON.stringify(a.charm) === JSON.stringify(b.charm)) {
      assert.equal(result.winner, 'draw')
      assert.equal(result.totalA, result.totalB)
    }
  }),
  { numRuns: 150 },
)

// Invalid data always normalizes to a stable save with safe values.
fc.assert(
  fc.property(fc.jsonValue(), value => {
    const once = core.normalizeSave(value, AT)
    const twice = core.normalizeSave(once, AT)

    assert.deepEqual(twice, once)
    assert.equal(once.schemaVersion, 2)
    assert.ok(once.pet.level >= 1)
    assert.ok(once.pet.power >= 1)
    assert.ok(once.boss.depth >= 1)
    assert.ok(once.boss.hp >= 0 && once.boss.hp <= once.boss.maxHp)

    if (once.charm !== null) {
      assert.ok(once.charm.secondAbility === null || once.charm.secondAbility !== once.charm.ability)
      assert.ok(once.charm.boon === null || once.charm.rarity === 'mythic')
      assert.ok(once.charm.luck >= 0 && once.charm.luck <= 0.25)
    }
  }),
  { numRuns: 200 },
)

// A resolved duel link always decodes into the same match.
fc.assert(
  fc.property(fc.integer({ min: 1, max: 1_000_000 }), seed => {
    const save = core.defaultSave(AT)
    save.pet.name = 'Mochi'
    save.pet.level = 3
    save.pet.power = 8
    save.pet.threshold = 20
    save.charm = core.charmOf(`prop-charm-${seed}`)

    const opponent = core.defaultSave(AT)
    opponent.pet.name = 'Biscuit'
    opponent.boss.depth = 4
    const resolved = core.resolveDuel(save, core.duelCodeOf(opponent), AT + seed)

    assert.ok(resolved !== null)
    assert.ok(resolved.link.startsWith('https://tolgasumer.github.io/side-quest/duel.html?d='))

    const code = resolved.link.split('d=')[1] ?? ''
    const decoded = core.decodeDuelMatch(code)

    assert.deepEqual(decoded, resolved.result.match)
    assert.deepEqual(core.simulateDuel(decoded), resolved.result)
  }),
  { numRuns: 100 },
)

console.log('property tests passed')
