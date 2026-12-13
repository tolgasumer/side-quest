import assert from 'node:assert/strict'
import { mkdir, rm } from 'node:fs/promises'
import path from 'node:path'

import server from './.build/server.mjs'

const tmp = path.resolve('test/.tmp')
const project = path.join(tmp, 'project')

async function makeGame(shared = new Map()) {
  const storage = shared
  const hooks = {}
  const handlers = {}
  const events = []
  let wake = null

  const ctx = {
    app: { version: 'test' },
    options: { keeperName: 'Tolga', panel: 'command', glyphs: 'emoji', testPattern: '', bashSignals: true },
    location: { directory: project, project: { canonical: project } },
    storage: {
      get: async key => storage.get(key),
      set: async (key, value) => storage.set(key, value),
      remove: async key => storage.delete(key),
    },
    rpc: {
      register: async (_definition, next) => {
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
            yield { type: 'session.idle' }
          }
        })(),
    },
  }

  const cleanup = await server.setup(ctx)
  const run = async (id, tool, input, status = 'completed') => {
    await hooks['execute.after']({
      id,
      tool,
      input,
      status,
      ...(status === 'completed' ? { result: { metadata: { exitCode: 0 } } } : {}),
    })
  }
  const idle = async () => {
    const resolve = wake
    wake = null
    resolve?.()
    await new Promise(done => setTimeout(done, 50))
  }

  return { storage, hooks, handlers, events, run, idle, cleanup }
}

await rm(tmp, { recursive: true, force: true })
await mkdir(project, { recursive: true })

// An edit earns work XP, strikes the boss and persists the new schema.
{
  const game = await makeGame()

  await game.run('e1', 'edit', { path: 'a.ts', oldString: 'one', newString: 'two' })
  await game.idle()

  const state = await game.handlers.getState({})

  assert.ok(state.pet.xp > 0)
  assert.ok(state.boss.hp < state.boss.maxHp)
  assert.ok(state.lastStrike !== null)
  assert.equal(state.lastStrike.reels.length, 3)
  assert.ok(Number.isFinite(state.lastStrike.damage))
  assert.equal(state.greeting, null)
  assert.ok(state.lastStrike.moment === null || typeof state.lastStrike.moment.kind === 'string')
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

  assert.match(card.card, /VIBE PETS/)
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
      boss: { name: 'The Dust Bunny', depth: 1, hp: 24, maxHp: 24, elite: false, hits: 0, retry: false },
      createdAt: 1,
      updatedAt: 1,
    },
  })

  const game = await makeGame(shared)
  const state = await game.handlers.getState({})

  assert.equal(state.greeting, 'Mochi missed you.')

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
      boss: { name: 'The Dust Bunny', depth: 1, hp: 24, maxHp: 24, elite: false },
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

// A turn with no earning action does not attack.
{
  const game = await makeGame()

  await game.idle()

  const state = await game.handlers.getState({})

  assert.equal(state.pet.xp, 0)
  assert.equal(state.lastStrike, null)

  await game.cleanup()
}
