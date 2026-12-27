import assert from 'node:assert/strict'
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import server from './.build/server.mjs'

const tmp = path.resolve('test/.tmp')
const project = path.join(tmp, 'project')

async function makeGame(shared = new Map(), options = {}) {
  const storage = shared
  const hooks = {}
  const handlers = {}
  const events = []
  const rpcIds = []
  let wake = null
  let wakeSession = ''

  const ctx = {
    app: { version: 'test' },
    options: Object.assign(
      { keeperName: 'Tolga', panel: 'command', glyphs: 'emoji', testPattern: '', bashSignals: true },
      options.ctxOptions ?? {},
    ),
    location: { directory: project, project: { canonical: project } },
    storage: {
      get: async key => {
        if (options.beforeGet) await options.beforeGet(key)
        return storage.get(key)
      },
      set: async (key, value) => {
        if (options.beforeSet) await options.beforeSet(key, value)
        storage.set(key, value)
      },
      remove: async key => storage.delete(key),
    },
    rpc: {
      register: async (definition, next) => {
        rpcIds.push(definition.id)
        Object.assign(handlers, next)

        return {
          events: { emit: async (name, data) => events.push({ name, data }) },
          dispose: async () => undefined,
        }
      },
    },
    tool: {
      hook: async (name, callback) => {
        hooks[name] = callback

        return { dispose: async () => undefined }
      },
    },
    event: {
      subscribe: () =>
        (async function* () {
          for (;;) {
            await new Promise(resolve => {
              wake = resolve
            })
            yield { type: 'session.idle', data: { sessionID: wakeSession } }
          }
        })(),
    },
  }

  const cleanup = await server.setup(ctx)
  const run = async (id, tool, input, status = 'completed', sessionID = '') => {
    await hooks['execute.after']({
      id,
      tool,
      input,
      sessionID,
      status,
      ...(status === 'completed' ? { result: { metadata: { exitCode: 0 } } } : {}),
    })
  }
  const idle = async (sessionID = '') => {
    wakeSession = sessionID
    const resolve = wake
    wake = null
    resolve?.()
    await new Promise(done => setTimeout(done, 50))
  }

  return { storage, hooks, handlers, events, rpcIds, run, idle, cleanup }
}

await rm(tmp, { recursive: true, force: true })
await mkdir(project, { recursive: true })

// Normal mode exposes only the game RPC and does not report playtest state.
{
  const game = await makeGame()
  const state = await game.handlers.getState({})

  assert.equal(state.playtest, false)
  assert.deepEqual(game.rpcIds, ['side-quest'])
  assert.equal(game.handlers.info, undefined)

  await game.cleanup()
}

// Playtest mode does not turn real work events into playtest turns.
{
  const game = await makeGame(new Map(), { ctxOptions: { playtest: true } })

  assert.deepEqual(game.rpcIds, ['side-quest', 'side-quest-playtest'])
  assert.equal(game.hooks['execute.after'], undefined)
  await game.idle('real-session')
  const state = await game.handlers.getState({})
  assert.equal(state.lastStrike, null)
  assert.equal(state.pet.xp, 0)

  await game.cleanup()
}

// An edit earns work XP, strikes the boss and persists the new schema.
{
  const game = await makeGame()

  await game.run('e1', 'edit', { path: 'a.ts', oldString: 'one', newString: 'two' })
  await game.idle()

  const state = await game.handlers.getState({})

  assert.ok(state.pet.xp > 0)
  assert.equal(state.boss.hp, state.boss.maxHp)
  assert.equal(state.boss.hits, 0)
  assert.ok(state.lastStrike !== null)
  assert.equal(state.lastStrike.reels.length, 3)
  assert.ok(Number.isFinite(state.lastStrike.damage))
  assert.ok(state.lastStrike.rounds.length >= 1)
  assert.equal(state.lastStrike.rolls, state.lastStrike.rounds.length)
  assert.ok(state.lastStrike.killed !== state.lastStrike.escaped)
  assert.equal(state.lastStrike.moment?.kind, state.lastStrike.killed ? 'boss-down' : 'escape')
  assert.equal(state.lastStrike.form, null)
  assert.equal(state.lastStrike.warmUp, true)
  assert.ok(state.lastStrike.spinLimit >= 1)
  assert.ok(state.lastStrike.bossDepth >= 1)
  assert.deepEqual(state.lastStrike.medals, [])
  assert.ok(state.avgSpin > 0)
  assert.equal(state.spinPreview === null, state.drop === null)
  assert.ok(state.winChance >= 0 && state.winChance <= 1)
  assert.equal(state.winPreview === null, state.drop === null)
  assert.equal(state.boss.trait.name, 'Slippery')
  assert.match(state.boss.intro, /grumpy and ready to pop/)
  assert.equal(state.boss.limit, 4)
  assert.equal(state.pet.record.wins, 1)
  assert.equal(state.pet.record.streak, 1)
  assert.equal(state.pet.record.bestStreak, 1)
  assert.equal(state.pet.record.escapes, 0)

  if (state.lastStrike.killed) {
    assert.equal(state.boss.depth, 2)
    assert.ok(state.drop !== null)
  } else {
    assert.equal(state.boss.retry, true)
    assert.equal(state.drop, null)
  }

  assert.equal(state.greeting, null)
  assert.ok(game.events.some(event => event.name === 'changed'))

  const stored = game.storage.get('save-v2')

  assert.ok(stored)
  assert.equal(stored.save.schemaVersion, 2)
  assert.ok(stored.revision >= 1)

  await game.cleanup()
}

// The pet can change look, and the card carries the pet.
{
  const game = await makeGame()

  await game.handlers.pet({ species: 'owl' })
  await game.handlers.name({ name: '  Mochi  ' })

  const state = await game.handlers.getState({})

  assert.equal(state.pet.species, 'owl')
  assert.equal(state.pet.name, 'Mochi')

  const card = await game.handlers.card({})

  assert.match(card.card, /SIDE QUEST/)
  assert.match(card.card, /Mochi the Owl/)
  assert.match(card.footer, /Mochi/)

  await game.cleanup()
}

// A save from a long break opens with a greeting.
{
  const shared = new Map()

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', name: 'Mochi', level: 4, xp: 0, threshold: 25, power: 10 },
      charm: null,
      pendingCharm: null,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: 1,
    },
  })

  const game = await makeGame(shared)
  const state = await game.handlers.getState({})

  assert.equal(state.greeting, 'Mochi napped 8h+: +8 XP.')
  assert.equal(state.pet.xp, 8)
  assert.equal(state.boss.hp, 24)

  await game.cleanup()
}

// Offline training is capped, runs once and never moves the boss.
{
  const shared = new Map()
  const half = 60 * 60 * 1000
  const before = Date.now() - 20 * half

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', level: 2, xp: 0, threshold: 15, power: 6 },
      charm: null,
      pendingCharm: null,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 20, maxHp: 24, elite: false, hits: 2, retry: false },
      createdAt: 1,
      updatedAt: before,
    },
  })

  const first = await makeGame(shared)
  const afterNap = await first.handlers.getState({})

  assert.equal(afterNap.greeting, 'Fox napped 8h+: +8 XP.')
  assert.equal(afterNap.pet.xp, 8)
  assert.equal(afterNap.boss.hp, 20)
  assert.equal(afterNap.boss.hits, 2)

  await first.cleanup()

  const second = await makeGame(shared)
  const again = await second.handlers.getState({})

  assert.equal(again.pet.xp, 8)
  assert.equal(again.greeting, null)

  await second.cleanup()
}

// Fuse turns the waiting charm into permanent power without changing the slot.
{
  const shared = new Map()
  const charm = {
    id: 'fuse-me',
    name: 'Waiting Bell',
    style: 'heavy',
    ability: 'jingle',
    rarity: 'rare',
    power: 2,
    xp: 0,
    luck: 0.1,
    dropChance: 0.25,
  }

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', level: 1, xp: 0, threshold: 10, power: 4, evolutions: 0, evolvedPower: 0, keepsakes: 0 },
      charm: null,
      pendingCharm: charm,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: Date.now(),
    },
  })

  const game = await makeGame(shared)
  const before = await game.handlers.getState({})

  assert.equal(before.drop?.fuse, 1)
  assert.equal(before.drop?.redrawn, false)
  assert.ok(before.avgSpin > 0)
  assert.equal(before.spinPreview?.now, before.avgSpin)
  assert.ok(Number.isFinite(before.spinPreview?.equip))
  assert.ok(Number.isFinite(before.spinPreview?.fuse))
  assert.equal(before.winPreview?.now, before.winChance)
  assert.ok(before.winPreview?.equip >= 0 && before.winPreview?.equip <= 1)
  assert.ok(before.winPreview?.fuse >= 0 && before.winPreview?.fuse <= 1)

  await game.handlers.fuse({})

  const after = await game.handlers.getState({})

  assert.equal(after.drop, null)
  assert.equal(after.spinPreview, null)
  assert.equal(after.winPreview, null)
  assert.ok(after.winChance >= before.winChance)
  assert.equal(after.charm, null)
  assert.equal(after.pet.keepsakes, 1)
  assert.equal(after.pet.power, 5)

  await game.cleanup()
}

// Redraw swaps a waiting charm for a new one of the same rarity, once.
{
  const shared = new Map()
  const charm = {
    id: 'redraw-me',
    name: 'Waiting Bell',
    style: 'heavy',
    ability: 'jingle',
    rarity: 'rare',
    tier: 2,
    power: 2,
    xp: 1,
    luck: 0.1,
    dropChance: 0.25,
  }

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', level: 1, xp: 0, threshold: 10, power: 4, evolutions: 0, evolvedPower: 0, keepsakes: 0 },
      charm: null,
      pendingCharm: charm,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: Date.now(),
    },
  })

  const game = await makeGame(shared)
  const before = await game.handlers.getState({})

  assert.equal(before.drop?.redrawn, false)

  await game.handlers.redraw({})

  const after = await game.handlers.getState({})

  assert.equal(after.drop?.redrawn, true)
  assert.equal(after.drop?.rarity, 'rare')
  assert.equal(after.drop?.tier, 2)
  assert.equal(after.drop?.name === charm.name && after.drop?.ability === charm.ability && after.drop?.power === charm.power && after.drop?.xp === charm.xp && after.drop?.luck === charm.luck, false)
  assert.ok(Number.isFinite(after.spinPreview?.equip))
  assert.ok(after.winPreview?.now === after.winChance)
  assert.equal(JSON.parse(JSON.stringify(game.storage.get('save-v2'))).save.pendingCharm.redrawn, true)

  await game.handlers.redraw({})

  const again = await game.handlers.getState({})

  assert.deepEqual(again.drop, after.drop)

  await game.cleanup()
}

// Evolve banks the level track, keeps the boss and resets the pet to Lv.1.
{
  const shared = new Map()

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: {
        species: 'fox',
        name: 'Mochi',
        level: 15,
        xp: 0,
        threshold: 80,
        power: 35,
        evolutions: 0,
        evolvedPower: 0,
        keepsakes: 5,
      },
      charm: null,
      pendingCharm: null,
      boss: { name: 'The Rattlebones', depth: 6, hp: 54, maxHp: 54, elite: false, hits: 3, retry: false },
      createdAt: 1,
      updatedAt: Date.now(),
    },
  })

  const game = await makeGame(shared)
  const before = await game.handlers.getState({})

  assert.equal(before.pet.canEvolve, true)
  assert.equal(before.pet.evolutions, 0)

  await game.handlers.evolve({})

  const after = await game.handlers.getState({})

  assert.equal(after.pet.level, 1)
  assert.equal(after.pet.xp, 0)
  assert.equal(after.pet.power, 48)
  assert.equal(after.pet.evolutions, 1)
  assert.equal(after.pet.evolvedPower, 35)
  assert.equal(after.pet.keepsakes, 5)
  assert.equal(after.pet.canEvolve, false)
  assert.equal(after.boss.depth, 6)
  assert.equal(after.boss.hp, 54)

  await game.cleanup()
}

// A pending charm survives a reload and can be equipped.
{
  const shared = new Map()
  const charm = {
    id: 'waiting',
    name: 'Waiting Bell',
    style: 'heavy',
    rarity: 'rare',
    power: 2,
    xp: 0,
    luck: 0.1,
    dropChance: 0.25,
  }

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', level: 1, xp: 0, threshold: 10, power: 4 },
      charm: null,
      pendingCharm: charm,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false },
      createdAt: 1,
      updatedAt: 1,
    },
  })

  const game = await makeGame(shared)
  const before = await game.handlers.getState({})

  assert.equal(before.drop?.name, 'Waiting Bell')

  await game.handlers.equip({})

  const after = await game.handlers.getState({})

  assert.equal(after.drop, null)
  assert.equal(after.charm?.name, 'Waiting Bell')

  await game.cleanup()
}

// Work done while a charm waits is queued and played when the charm is equipped.
{
  const shared = new Map()
  const now = Date.now()
  const charm = {
    id: 'waiting-work',
    name: 'Waiting Bell',
    style: 'heavy',
    ability: 'jingle',
    rarity: 'rare',
    power: 2,
    xp: 0,
    luck: 0.1,
    dropChance: 0.25,
  }

  shared.set('save-v2', {
    revision: 1,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', level: 2, xp: 0, threshold: 15, power: 6 },
      charm: null,
      pendingCharm: charm,
      queuedTurns: [],
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 10_000, maxHp: 10_000, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: now,
    },
  })

  const game = await makeGame(shared)

  await game.run('queued-1', 'edit', { path: 'a.ts', oldString: 'one', newString: 'two' })
  await game.idle()
  await game.run('queued-2', 'edit', { path: 'a.ts', oldString: 'two', newString: 'three' })
  await game.idle()

  const before = await game.handlers.getState({})

  assert.equal(before.queuedTurns, 2)
  assert.equal(before.pet.xp, 0)
  assert.equal(before.boss.hp, 10_000)

  await game.handlers.equip({})

  const after = await game.handlers.getState({})

  assert.equal(after.queuedTurns, 0)
  assert.equal(after.pet.xp >= 2, true)
  assert.notEqual(after.drop?.name, 'Waiting Bell')
  assert.ok(after.pet.xp >= 1)
  assert.ok(after.lastStrike !== null)
  assert.ok(after.lastStrike.rounds.length >= 1)
  assert.ok(after.lastStrike.killed !== after.lastStrike.escaped)
  assert.equal(after.boss.hp, after.boss.maxHp)
  assert.equal(after.boss.hits, 0)

  await game.cleanup()
}

// A duel code is created and a mirror duel resolves to a draw with a replay link.
{
  const game = await makeGame()
  const intro = await game.handlers.duel({ code: '' })

  assert.equal(intro.ok, true)
  assert.ok(intro.code)
  assert.match(intro.text, /Side Quest duel code/)
  assert.equal(intro.link, null)

  const out = await game.handlers.duel({ code: intro.code })

  assert.equal(out.ok, true)
  assert.match(out.text, /Draw!/)
  assert.match(out.link, /\/duel\.html\?d=/)
  assert.equal(out.summary, 'Draw!')
  assert.equal(out.code, null)

  const bad = await game.handlers.duel({ code: 'nope' })

  assert.equal(bad.ok, false)
  assert.equal(bad.text, 'That duel code is not valid.')

  await game.cleanup()
}

// A turn with no earning action does not attack.
{
  const game = await makeGame()

  await game.idle()

  const state = await game.handlers.getState({})

  assert.equal(state.pet.xp, 0)
  assert.equal(state.lastStrike, null)

  await game.cleanup()
}

// Tool actions from two sessions stay in their own turns.
{
  const game = await makeGame()

  await game.run('session-a-edit', 'edit', { path: 'a.ts', oldString: 'one', newString: 'two' }, 'completed', 'session-a')
  await game.run('session-b-test', 'shell', { command: 'npm test' }, 'completed', 'session-b')
  await game.idle('session-a')

  const afterA = await game.handlers.getState({})

  assert.equal(afterA.pet.xp, 1)

  await game.idle('session-b')

  const afterB = await game.handlers.getState({})

  assert.equal(afterB.pet.xp, 1)
  assert.equal(afterB.queuedTurns, 1)
  assert.equal(afterB.strikeSerial, 1)

  await game.cleanup()
}

// Direct mutations sync with newer storage before changing the save.
{
  const shared = new Map()
  const game = await makeGame(shared)
  const now = Date.now()

  shared.set('save-v2', {
    revision: 5,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', name: 'Remote', level: 5, xp: 0, threshold: 20, power: 12 },
      charm: null,
      pendingCharm: null,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: now,
    },
  })

  await game.handlers.name({ name: 'Local' })

  const state = await game.handlers.getState({})

  assert.equal(state.pet.level, 5)
  assert.equal(state.pet.name, 'Local')
  assert.equal(JSON.parse(JSON.stringify(shared.get('save-v2'))).save.pet.name, 'Local')

  await game.cleanup()
}

// A future-schema save is read-only instead of accepting fake in-memory changes.
{
  const shared = new Map()

  shared.set('save-v2', { revision: 1, save: { schemaVersion: 99 } })

  const game = await makeGame(shared)

  await assert.rejects(() => game.handlers.pet({ species: 'owl' }))
  const state = await game.handlers.getState({})

  assert.equal(state.pet.species, 'fox')
  assert.equal(JSON.parse(JSON.stringify(shared.get('save-v2'))).save.schemaVersion, 99)

  await game.cleanup()
}

// A save without the current envelope is replaced instead of migrated.
{
  const shared = new Map()

  shared.set('save-v2', {
    schemaVersion: 2,
    pet: { species: 'fox', name: 'Old', level: 4, xp: 0, threshold: 7, power: 10 },
    charm: null,
    pendingCharm: null,
    boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
    createdAt: 1,
    updatedAt: 1,
  })

  const game = await makeGame(shared)
  const state = await game.handlers.getState({})
  const stored = JSON.parse(JSON.stringify(shared.get('save-v2')))

  assert.equal(state.pet.level, 1)
  assert.equal(state.pet.name, '')
  assert.ok(stored.revision >= 1)
  assert.equal(stored.save.schemaVersion, 2)

  await game.cleanup()
}

// Playtest mode uses its own save, RPC and turn/scenario/reset controls.
{
  const shared = new Map()
  const realSave = {
    revision: 7,
    save: {
      schemaVersion: 2,
      pet: { species: 'fox', name: 'Remote', level: 5, xp: 0, threshold: 8, power: 12 },
      charm: null,
      pendingCharm: null,
      boss: { name: 'The Sleepy Zombie', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: 1,
    },
  }

  shared.set('save-v2', JSON.parse(JSON.stringify(realSave)))

  const game = await makeGame(shared, { ctxOptions: { playtest: true } })
  const initial = await game.handlers.getState({})

  assert.equal(initial.playtest, true)
  assert.equal(initial.pet.name, '')
  assert.deepEqual(game.rpcIds, ['side-quest', 'side-quest-playtest'])

  const info = await game.handlers.info({})

  assert.deepEqual(info.turns.map(turn => turn.id), ['small', 'test', 'commit', 'mixed'])
  assert.deepEqual(info.profiles.map(profile => profile.id), ['fresh', 'mid', 'elder', 'champion', 'cycle2'])
  assert.ok(info.scenarios.some(scenario => scenario.id === 'jackpot-5x' && scenario.group === 'Fight' && scenario.seed === 'playtest:jackpot-5x:4'))
  assert.ok(info.scenarios.some(scenario => scenario.id === 'evolve' && scenario.group === 'Progress'))
  assert.ok(info.scenarios.some(scenario => scenario.id === 'queued' && scenario.group === 'State'))

  await game.handlers.turn({ preset: 'small' })
  let state = await game.handlers.getState({})

  assert.equal(state.lastStrike.warmUp, true)
  assert.equal(state.lastStrike.killed, true)
  assert.ok(['rare', 'epic', 'mythic'].includes(state.drop.rarity))
  assert.ok(shared.has('save-v2-playtest'))
  assert.deepEqual(JSON.parse(JSON.stringify(shared.get('save-v2'))), realSave)
  assert.deepEqual(game.events.at(-1), { name: 'changed', data: {} })

  await game.handlers.equip({})
  state = await game.handlers.getState({})
  assert.equal(state.drop, null)

  await game.handlers.reset({ profile: 'mid' })
  state = await game.handlers.getState({})
  assert.equal(state.pet.name, 'Mochi')
  assert.equal(state.pet.level, 8)
  assert.equal(state.pet.record.streak, 2)
  assert.equal(state.lastStrike, null)

  await game.handlers.reset({ profile: 'fresh' })
  state = await game.handlers.getState({})
  assert.equal(state.pet.level, 1)
  assert.equal(state.pet.name, '')
  assert.equal(state.lastStrike, null)

  await assert.rejects(() => game.handlers.turn({ preset: 'nope' }))
  await assert.rejects(() => game.handlers.scenario({ id: 'nope' }))
  await assert.rejects(() => game.handlers.reset({ profile: 'nope' }))

  await game.cleanup()
}

// Every playtest scenario lands its promised repeatable moment.
{
  const game = await makeGame(new Map(), { ctxOptions: { playtest: true } })
  const scenario = async id => {
    await game.handlers.scenario({ id })
    return game.handlers.getState({})
  }

  const warmup = await scenario('warmup')
  assert.equal(warmup.lastStrike.warmUp, true)
  assert.equal(warmup.lastStrike.killed, true)
  assert.ok(['rare', 'epic', 'mythic'].includes(warmup.drop.rarity))

  const normalWin = await scenario('normal-win')
  assert.equal(normalWin.lastStrike.killed, true)
  assert.equal(normalWin.lastStrike.warmUp, false)
  assert.ok(normalWin.drop !== null)

  const nearMiss = await scenario('near-miss')
  assert.deepEqual(nearMiss.lastStrike.rounds[0].reels, [true, true, false])
  assert.ok(nearMiss.lastStrike.rounds.length >= 2)

  const freeSpin = await scenario('free-spin')
  assert.ok(freeSpin.lastStrike.rounds.some(round => (round.note ?? '').includes("miss didn't count")))
  assert.equal(freeSpin.lastStrike.killed, true)

  const jackpot4 = await scenario('jackpot-4x')
  assert.equal(jackpot4.lastStrike.killed, true)
  assert.equal(jackpot4.lastStrike.spinLimit, 4)
  assert.equal(jackpot4.lastStrike.rounds.length, 4)
  assert.deepEqual(jackpot4.lastStrike.rounds.at(-1).reels, [true, true, true])
  assert.match(jackpot4.lastStrike.rounds.at(-1).note, /triple x4/)
  assert.doesNotMatch(jackpot4.lastStrike.rounds.at(-1).note, /triple \+1x/)

  const jackpot5 = await scenario('jackpot-5x')
  assert.equal(jackpot5.lastStrike.killed, true)
  assert.equal(jackpot5.lastStrike.spinLimit, 4)
  assert.equal(jackpot5.lastStrike.rounds.length, 4)
  assert.deepEqual(jackpot5.lastStrike.rounds.at(-1).reels, [true, true, true])
  assert.match(jackpot5.lastStrike.rounds.at(-1).note, /triple x4/)
  assert.match(jackpot5.lastStrike.rounds.at(-1).note, /triple \+1x/)

  const closeEscape = await scenario('escape-close')
  const lastRound = closeEscape.lastStrike.rounds.at(-1)
  assert.equal(closeEscape.lastStrike.escaped, true)
  assert.equal(closeEscape.lastStrike.killed, false)
  assert.ok(lastRound.hp > 0)
  assert.equal(Math.ceil(lastRound.hp / closeEscape.pet.power), 1)

  const levelUp = await scenario('level-up')
  assert.equal(levelUp.lastStrike.leveled, true)
  assert.equal(levelUp.lastStrike.evolved, false)
  assert.equal(levelUp.pet.level, 7)

  const newForm = await scenario('new-form')
  assert.equal(newForm.lastStrike.evolved, true)
  assert.equal(newForm.lastStrike.form, 'adult')
  assert.equal(newForm.pet.level, 10)

  const evolved = await scenario('evolve')
  assert.equal(evolved.lastStrike, null)
  assert.equal(evolved.pet.evolutions, 1)
  assert.equal(evolved.pet.level, 1)
  assert.equal(evolved.pet.stage, 'baby')

  for (const streak of [3, 5, 10]) {
    const state = await scenario(`streak-${streak}`)
    assert.equal(state.lastStrike.killed, true)
    assert.equal(state.pet.record.streak, streak)
    assert.ok(state.pet.record.bestStreak >= streak)
  }

  const mythic = await scenario('mythic')
  assert.equal(mythic.lastStrike.killed, true)
  assert.equal(mythic.lastStrike.moment.champion, true)
  assert.equal(mythic.lastStrike.moment.mythic, mythic.drop.name)
  assert.equal(mythic.drop.rarity, 'mythic')

  const champion = await scenario('champion')
  assert.equal(champion.lastStrike.killed, true)
  assert.equal(champion.lastStrike.moment.champion, true)
  assert.equal(champion.lastStrike.moment.mythic, null)
  assert.equal(champion.boss.depth, 21)
  assert.equal(champion.boss.cycle, 2)

  const waiting = await scenario('waiting')
  assert.ok(waiting.drop !== null)
  assert.equal(waiting.queuedTurns, 0)
  assert.equal(waiting.lastStrike, null)

  const queued = await scenario('queued')
  assert.ok(queued.drop !== null)
  assert.equal(queued.queuedTurns, 2)
  assert.equal(queued.lastStrike, null)
  assert.equal(queued.strikeSerial, waiting.strikeSerial)

  await game.handlers.equip({})
  const afterEquip = await game.handlers.getState({})
  assert.ok(afterEquip.lastStrike !== null)
  assert.ok(afterEquip.queuedTurns < 2)

  await game.cleanup()
}

// A playtest turn made while a charm waits queues the turn.
{
  const game = await makeGame(new Map(), { ctxOptions: { playtest: true } })

  await game.handlers.scenario({ id: 'waiting' })
  await game.handlers.turn({ preset: 'mixed' })
  let state = await game.handlers.getState({})

  assert.equal(state.queuedTurns, 1)
  assert.equal(state.lastStrike, null)
  assert.equal(state.strikeSerial, 0)

  await game.handlers.equip({})
  state = await game.handlers.getState({})
  assert.ok(state.lastStrike !== null)
  assert.equal(state.queuedTurns, 0)

  await game.cleanup()
}

// Concurrent saves keep the later mutation instead of clobbering it while a write is in flight.
{
  let release
  let hold = true
  const gate = new Promise(resolve => {
    release = resolve
  })
  const game = await makeGame(new Map(), {
    beforeSet: async () => {
      if (hold) {
        hold = false
        await gate
      }
    },
  })

  const first = game.handlers.pet({ species: 'owl' })
  await new Promise(resolve => setTimeout(resolve, 10))
  const second = game.handlers.name({ name: 'Mochi' })
  release()
  await Promise.all([first, second])

  const state = await game.handlers.getState({})

  assert.equal(state.pet.species, 'owl')
  assert.equal(state.pet.name, 'Mochi')
  const stored = JSON.parse(JSON.stringify(game.storage.get('save-v2'))).save
  assert.equal(stored.pet.species, 'owl')
  assert.equal(stored.pet.name, 'Mochi')

  await game.cleanup()
}
