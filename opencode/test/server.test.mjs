import assert from 'node:assert/strict'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

import server from './.build/server.mjs'

const tmp = path.resolve('test/.tmp')
const project = path.join(tmp, 'project')

async function makeGame(shared = new Map()) {
  const storage = shared
  const hooks = {}
  const handlers = {}
  const events = []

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
      subscribe: () => (async function* () {})(),
    },
  }

  const cleanup = await server.setup(ctx)
  const run = async (id, tool, input, status = 'completed') => {
    if (tool === 'write') {
      await hooks['execute.before']({ id, tool, input })
    }

    await hooks['execute.after']({
      id,
      tool,
      input,
      status,
      ...(status === 'completed' ? { result: { metadata: { exitCode: 0 } } } : {}),
    })
  }

  return { storage, hooks, handlers, events, run, cleanup }
}

await rm(tmp, { recursive: true, force: true })
await mkdir(project, { recursive: true })
await writeFile(path.join(project, 'big.txt'), `${'old\n'.repeat(120)}`, 'utf8')

// A write over a long file earns the deletion rule because the prior file is read.
{
  const game = await makeGame()

  await game.run('w1', 'write', { path: 'big.txt', content: 'new\n' })

  const state = await game.handlers.getState({})

  assert.equal(state.progress, 4)
  assert.equal(state.guide.length, 12)

  const stored = game.storage.get('save')

  assert.ok(stored)
  assert.equal(stored.save.stats.edits, 1)
  assert.ok(stored.save.stats.linesDeleted >= 100)
  assert.ok(stored.revision >= 2)

  await game.cleanup()
}

// Two commits hatch exactly one pet and emit both event kinds.
{
  const game = await makeGame()

  await game.run('c1', 'bash', { command: 'git commit -m "one"' })
  await game.run('c2', 'bash', { command: 'git commit -m "two"' })

  const state = await game.handlers.getState({})

  assert.equal(state.hatches, 1)
  assert.equal(state.progress, 0)
  assert.ok(state.found >= 1)
  assert.equal(game.events.filter(event => event.name === 'changed').length, 2)
  assert.equal(game.events.filter(event => event.name === 'hatched').length, 1)

  const acted = game.events.filter(event => event.name === 'acted')

  assert.equal(acted.length, 2)
  assert.equal(acted[0]?.data.label, '+5 commit')

  const hatched = game.events.find(event => event.name === 'hatched')

  assert.ok(hatched)
  assert.equal(state.familiar.name, hatched.data.name)
  assert.equal(typeof hatched.data.rank, 'string')
  assert.equal(typeof hatched.data.level, 'number')
  assert.equal(typeof hatched.data.isRankUp, 'boolean')

  const card = await game.handlers.card({})

  assert.match(card.card, /VIBE PETS/)
  assert.ok(card.footer.includes('found'))

  const other = state.guide.find(entry => entry.owned && entry.name !== state.familiar.name)

  if (other) {
    await game.handlers.focus({ speciesID: other.id })

    const focused = await game.handlers.getState({})

    assert.equal(focused.familiar.name, other.name)
  }

  await game.cleanup()
}

// A failed test run counts as red, not green, and pays nothing.
{
  const game = await makeGame()

  await game.run('r1', 'bash', { command: 'npm test' }, 'error')

  const state = await game.handlers.getState({})
  const stored = game.storage.get('save')

  assert.equal(state.progress, 0)
  assert.equal(stored.save.stats.testsRed, 1)
  assert.equal(stored.save.stats.testsGreen, 0)

  await game.cleanup()
}

// A hatch that crosses a rank threshold says so in the hatched event.
{
  const storage = new Map()
  const seed = {
    schemaVersion: 2,
    activeSpeciesId: 'nib',
    progress: 5,
    hatches: 49,
    roster: [{ speciesId: 'nib', stars: 1, genomeSeed: 'seed', firstFoundAt: 1, lastFoundAt: 1 }],
    stats: { hatches: 49 },
    log: [],
    createdAt: 1,
    updatedAt: 1,
  }

  storage.set('save', { revision: 1, save: seed })

  const game = await makeGame(storage)

  await game.run('r1', 'bash', { command: 'git commit -m "rank"' })

  const hatched = game.events.find(event => event.name === 'hatched')

  assert.ok(hatched)
  assert.equal(hatched.data.rank, 'Zookeeper')
  assert.equal(hatched.data.level, 50)
  assert.equal(hatched.data.isRankUp, true)
  assert.equal(hatched.data.stage, 1)
  assert.equal(hatched.data.isEvolution, false)

  await game.cleanup()
}

// Renaming the active pet changes the state, the card and the header.
{
  const game = await makeGame()

  const before = await game.handlers.getState({})
  const original = before.familiar.name

  assert.equal(before.types.length, 4)
  assert.ok(before.types.every(type => type.total > 0))

  await game.handlers.rename({ nickname: 'Mochi' })

  const named = await game.handlers.getState({})
  const card = await game.handlers.card({})

  assert.equal(named.familiar.name, 'Mochi')
  assert.match(named.familiar.title, /^Mochi /)
  assert.match(card.card, /Mochi/)

  await game.handlers.rename({ nickname: '' })

  const cleared = await game.handlers.getState({})

  assert.equal(cleared.familiar.name, original)

  await game.cleanup()
}

// A rank-up offers keepsake eggs, and the chosen one guides the next hatch.
{
  const storage = new Map()
  const seed = {
    schemaVersion: 2,
    activeSpeciesId: 'nib',
    progress: 9,
    hatches: 9,
    roster: [{ speciesId: 'nib', stars: 1, genomeSeed: 'seed', firstFoundAt: 1, lastFoundAt: 1 }],
    stats: { hatches: 9 },
    log: [],
    createdAt: 1,
    updatedAt: 1,
  }

  storage.set('save', { revision: 1, save: seed })

  const game = await makeGame(storage)

  await game.run('r1', 'bash', { command: 'git commit -m "rank"' })

  const ranked = await game.handlers.getState({})

  assert.ok(ranked.keepsake)
  assert.ok(ranked.keepsake.options.length > 0)

  const chosen = ranked.keepsake.options[0].id

  await game.handlers.keepsake({ speciesID: chosen })

  const picked = await game.handlers.getState({})

  assert.equal(picked.keepsake.chosen, chosen)

  await game.run('r2', 'bash', { command: 'git commit -m "fill"' })
  await game.run('e1', 'edit', { path: 'a.txt', oldString: 'a', newString: 'b' })

  const hatched = await game.handlers.getState({})

  assert.equal(hatched.familiar.id, chosen)
  assert.equal(hatched.keepsake, null)

  await game.cleanup()
}

// A card link carries a visit postcard the other side can open.
{
  const game = await makeGame()

  const card = await game.handlers.card({})

  assert.match(card.link, /card\.html\?d=/)
  assert.ok(card.code)

  await game.handlers.visit({ code: card.code })

  const visiting = await game.handlers.getState({})

  assert.ok(visiting.visitor)
  assert.equal(visiting.visitor.id, visiting.familiar.id)
  assert.equal(visiting.visitor.title, visiting.familiar.title)

  await game.handlers.visit({ code: '' })

  const cleared = await game.handlers.getState({})

  assert.equal(cleared.visitor, null)

  await game.cleanup()
}

// A shell command that earns nothing neither writes nor announces.
{
  const game = await makeGame()

  await game.run('z1', 'bash', { command: 'node build.js' })

  const stored = game.storage.get('save').save

  assert.equal(stored.stats.actions, 0)
  assert.equal(stored.progress, 0)
  assert.equal(game.events.length, 0)

  await game.cleanup()
}

// Two live sessions share one store without losing each other's work.
{
  const storage = new Map()
  const one = await makeGame(storage)
  const two = await makeGame(storage)

  await one.run('a1', 'bash', { command: 'git commit -m "a one"' })
  await two.run('b1', 'bash', { command: 'git commit -m "b one"' })
  await one.run('a2', 'bash', { command: 'git commit -m "a two"' })
  await two.run('b2', 'bash', { command: 'git commit -m "b two"' })

  const stored = storage.get('save').save

  assert.equal(stored.stats.commits, 4)
  assert.equal(stored.hatches, 2)
  assert.equal(stored.progress, 0)

  for (const game of [one, two]) {
    const seen = await game.handlers.getState({})

    assert.equal(seen.hatches, 2)
    assert.ok(seen.found >= 2)
    assert.match((await game.handlers.card({})).card, /\| 4 commits/)
  }

  await one.cleanup()
  await two.cleanup()
}

await rm(tmp, { recursive: true, force: true })
console.log('opencode adapter: writes, commits, hatches, cards, red tests and shared stores pass')
