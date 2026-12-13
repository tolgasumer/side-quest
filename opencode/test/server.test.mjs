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

// An edit becomes one autonomous battle and one changed event.
{
  const game = await makeGame()

  await game.run('e1', 'edit', { path: 'a.ts', oldString: 'one', newString: 'two' })
  await game.idle()

  const state = await game.handlers.getState({})

  assert.equal(state.hero.wins + state.hero.losses, 1)
  assert.ok(state.hero.xp > 0)
  assert.ok(state.lastBattle !== null)
  assert.equal(state.lastBattle.reels.length, 3)
  assert.ok(Number.isFinite(state.lastBattle.hitChance))
  assert.ok(game.events.some(event => event.name === 'changed'))

  const stored = game.storage.get('save')

  assert.ok(stored)
  assert.equal(stored.save.schemaVersion, 1)
  assert.ok(stored.revision >= 1)

  await game.cleanup()
}

// A full bar can be spent on a class, and the card carries the guild name.
{
  const shared = new Map()
  shared.set('save', {
    revision: 1,
    save: {
      schemaVersion: 1,
      hero: { className: 'Warrior', power: 4, level: 0, xp: 6, threshold: 6, wins: 0, losses: 0, charm: null },
      pity: 0,
      createdAt: 1,
      updatedAt: 1,
    },
  })

  const game = await makeGame(shared)
  const before = await game.handlers.getState({})

  assert.equal(before.levelReady, true)

  await game.handlers.choose({ className: 'Mage' })

  const after = await game.handlers.getState({})

  assert.equal(after.hero.className, 'Mage')
  assert.equal(after.hero.level, 1)
  assert.equal(after.hero.power, 6)
  assert.equal(after.hero.xp, 0)

  const card = await game.handlers.card({})

  assert.match(card.card, /VIBE GUILD/)
  assert.match(card.footer, /Mage/)

  await game.cleanup()
}

// A pending charm survives a reload and can be equipped.
{
  const shared = new Map()
  const charm = {
    id: 'waiting',
    name: 'Waiting Blade',
    className: 'Warrior',
    rarity: 'rare',
    power: 2,
    xp: 0,
    tie: false,
    luck: 0.1,
    dropChance: 0.25,
  }

  shared.set('save', {
    revision: 1,
    save: {
      schemaVersion: 1,
      hero: { className: 'Warrior', power: 4, level: 0, xp: 0, threshold: 6, wins: 0, losses: 0, charm: null },
      pendingCharm: charm,
      pendingLean: 'Mage',
      pity: 0,
      createdAt: 1,
      updatedAt: 1,
    },
  })

  const game = await makeGame(shared)
  const before = await game.handlers.getState({})

  assert.equal(before.drop?.name, 'Waiting Blade')

  await game.handlers.equip({})

  const after = await game.handlers.getState({})

  assert.equal(after.drop, null)
  assert.equal(after.charm?.name, 'Waiting Blade')

  await game.cleanup()
}

// A turn with no earning action does not fight.
{
  const game = await makeGame()

  await game.idle()

  const state = await game.handlers.getState({})

  assert.equal(state.hero.wins + state.hero.losses, 0)
  assert.equal(state.lastBattle, null)

  await game.cleanup()
}
