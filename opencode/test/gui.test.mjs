import assert from 'node:assert/strict'
import Module from 'node:module'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const tokens = { command: {}, pill: {}, panel: {} }
const state = {
  familiar: {
    id: 'nib',
    name: 'Bloop',
    title: 'Bloop the Steady',
    glyph: '🫧',
    rarity: 'common',
    affinity: 'Fire',
    flavor: 'It finishes your sentences.',
    stars: 1,
    isPrismatic: false,
    stage: 1,
    stageLabel: '',
  },
  options: { glyphs: 'emoji' },
  progress: 4,
  hatchCost: 10,
  found: 1,
  total: 18,
  hatches: 1,
  guide: [],
  log: [],
  settings: {},
}

const events = new Map()
const toasts = []
const opened = []
const copied = []
const commands = []
const pills = []
const panels = []
const calls = []

const ctx = {
  id: 'vibe-pets',
  add(token, contribution) {
    if (token === tokens.command) commands.push(contribution)
    if (token === tokens.pill) pills.push(contribution)
    if (token === tokens.panel) panels.push(contribution)
  },
  client: {
    rpc: () => ({
      getState: async (input, options) => {
        calls.push({ method: 'getState', options })

        return state
      },
      card: async (input, options) => {
        calls.push({ method: 'card', options })

        return { card: 'CARD', footer: 'vibe-pets' }
      },
      focus: async (input, options) => {
        calls.push({ method: 'focus', input, options })

        return undefined
      },
      events: {
        on: (name, handler) => {
          events.set(name, handler)

          return () => events.delete(name)
        },
      },
    }),
  },
  sessions: { current: () => ({ id: 'ses_test', location: { directory: 'D:\\repo' } }) },
  layout: { open: (key, session) => opened.push({ key, session }) },
  toast: { show: options => toasts.push(options) },
  system: { copy: async text => copied.push(text) },
}

const load = Module._load

Module._load = function (request, ...rest) {
  if (request === 'solid-js/web') {
    return {
      template: () => ({}),
      createComponent: () => ({}),
      insert: () => undefined,
      effect: () => undefined,
      memo: fn => fn,
      setStyleProperty: () => undefined,
      addEventListener: () => undefined,
      delegateEvents: () => undefined,
    }
  }

  if (request === 'solid-js') {
    return {
      Show: {},
      For: {},
      createSignal: initial => {
        let value = initial

        return [() => value, next => { value = next }]
      },
    }
  }

  if (request === '@opencode/plugin/gui') {
    return {
      Plugin: { define: plugin => plugin },
      Command: tokens.command,
      ComposerPill: tokens.pill,
      Panel: tokens.panel,
    }
  }

  if (request === '@opencode/plugin/rpc') {
    return { Rpc: { define: definition => definition } }
  }

  return load.call(this, request, ...rest)
}

let definition

try {
  definition = require('../dist/gui-experimental.cjs').default
} finally {
  Module._load = load
}

assert.equal(typeof definition.setup, 'function')
assert.equal(definition.main, undefined)

const cleanup = definition.setup(ctx)
await new Promise(resolve => setImmediate(resolve))

assert.equal(pills.length, 1)
assert.equal(pills[0].id, 'band')
assert.match(pills[0].show().label, /^Bloop ★☆☆ · 4\/10$/)
assert.equal(pills[0].show().tone, undefined)

assert.equal(panels.length, 1)
assert.deepEqual(panels[0].list({ open: ['guide'] }).map(tab => tab.id), ['guide'])
assert.deepEqual(panels[0].list({ open: [] }), [])

assert.equal(commands.length, 2)
const pets = commands.find(entry => entry.id === 'pets')
const card = commands.find(entry => entry.id === 'card')
assert.equal(pets.slash.name, 'pets')
assert.equal(card.slash.name, 'card')

pets.run('guide')
assert.deepEqual(opened.at(-1), {
  key: 'vibe-pets:guide',
  session: { id: 'ses_test', location: { directory: 'D:\\repo' } },
})

const location = { location: { directory: 'D:\\repo' } }

assert.deepEqual(calls[0], { method: 'getState', options: location })

await card.run('--footer')
assert.deepEqual(calls.at(-1), { method: 'card', options: location })
assert.deepEqual(copied.at(-1), 'vibe-pets')
assert.equal(toasts.at(-1).description, 'Footer copied')

card.run()
await new Promise(resolve => setImmediate(resolve))
assert.deepEqual(opened.at(-1), {
  key: 'vibe-pets:guide',
  session: { id: 'ses_test', location: { directory: 'D:\\repo' } },
})

// An open card follows the save: a changed event redraws it.
const before = calls.filter(call => call.method === 'card').length
events.get('changed')()
await new Promise(resolve => setImmediate(resolve))
assert.equal(calls.filter(call => call.method === 'card').length, before + 1)

events.get('hatched')({ data: { label: 'Bloop hatched!' } })
assert.equal(toasts.at(-1).description, 'Bloop hatched!')

events.get('acted')({ data: { kind: 'commit', label: '+5 commit', points: 5 } })
assert.match(pills[0].show().label, /^\+5 commit · Bloop ★☆☆ · 4\/10$/)

assert.equal(typeof cleanup, 'function')
cleanup()
assert.equal(events.has('changed'), false)
assert.equal(events.has('acted'), false)
assert.equal(events.has('hatched'), false)

console.log('gui adapter ok')
