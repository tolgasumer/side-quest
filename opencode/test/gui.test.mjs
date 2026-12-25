import assert from 'node:assert/strict'
import Module from 'node:module'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const tokens = { command: {}, pill: {}, panel: {} }
const state = {
  pet: {
    species: 'fox',
    name: '',
    stage: 'baby',
    glyph: '🦊',
    level: 3,
    power: 12,
    xp: 4,
    threshold: 10,
    evolutions: 0,
    evolvedPower: 0,
    keepsakes: 0,
    canEvolve: false,
    canChangeSpecies: true,
    record: { wins: 0, escapes: 0, streak: 0, bestStreak: 0, champions: 0, mythics: 0 },
  },
  boss: {
    name: 'The Sleepy Zombie', depth: 1, cycle: 1, champion: false, hp: 20, maxHp: 24, elite: false, hits: 1, limit: 12,
    trait: { id: 'plain', name: 'Steady', rule: 'escapes at 5 spins', spins: 5 },
    intro: 'Small, soft, and in your way.',
  },
  charm: null,
  drop: null,
  avgSpin: 0,
  spinPreview: null,
  winChance: 0.5,
  winPreview: null,
  queuedTurns: 0,
  strikeSerial: 0,
  mood: null,
  lastStrike: null,
  options: { keeperName: 'You', glyphs: 'emoji' },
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
  id: 'side-quest',
  add(token, contribution) {
    if (token === tokens.command) commands.push(contribution)
    if (token === tokens.pill) pills.push(contribution)
    if (token === tokens.panel) panels.push(contribution)
  },
  client: {
    rpc: () => ({
      getState: async options => {
        calls.push({ method: 'getState', options })

        return state
      },
      pet: async input => {
        calls.push({ method: 'pet', input })

        return undefined
      },
      name: async input => {
        calls.push({ method: 'name', input })

        return undefined
      },
      equip: async () => {
        calls.push({ method: 'equip' })

        return undefined
      },
      fuse: async () => {
        calls.push({ method: 'fuse' })

        return undefined
      },
      redraw: async () => {
        calls.push({ method: 'redraw' })

        return undefined
      },
      evolve: async () => {
        calls.push({ method: 'evolve' })

        return undefined
      },
      card: async () => {
        calls.push({ method: 'card' })

        return { card: 'CARD', footer: 'FOOT', link: 'LINK', code: 'CODE' }
      },
      duel: async input => {
        calls.push({ method: 'duel', input })

        return input.code === ''
          ? { ok: true, text: 'duel intro', summary: 'Duel code ready', code: 'DUELCODE', link: null }
          : { ok: true, text: 'Mochi wins!', summary: 'Mochi wins!', code: null, link: 'https://example.test/duel.html?d=x' }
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
assert.equal(pills[0].show().label, '🦊 Fox · Lv.3')
assert.equal(pills[0].show().tone, undefined)

assert.equal(panels.length, 1)
assert.equal(panels[0].id, 'pets')
assert.deepEqual(panels[0].list({ open: ['pets'] }).map(tab => tab.id), ['pets'])
assert.deepEqual(panels[0].list({ open: [] }), [])

assert.equal(commands.length, 2)
const pets = commands.find(entry => entry.id === 'pets')
const card = commands.find(entry => entry.id === 'card')

assert.equal(pets.slash.name, 'pets')
assert.equal(card.slash.name, 'card')

pets.run('pet owl')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'pet' && call.input.species === 'owl'))

pets.run('name Mochi')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'name' && call.input.name === 'Mochi'))

pets.run('fuse')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'fuse'))

pets.run('redraw')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'redraw'))

state.pet.canEvolve = true
state.pet.evolutions = 1
pets.run('evolve')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'evolve'))
assert.match(pills[0].show().label, /★ Evolve/)
assert.equal(pills[0].show().tone, 'warning')

pets.run('duel')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'duel' && call.input.code === ''))
assert.ok(copied.includes('DUELCODE'))
assert.equal(toasts.at(-1)?.description, 'Duel code copied')

pets.run('duel ABCdef')
await new Promise(resolve => setImmediate(resolve))

assert.ok(calls.some(call => call.method === 'duel' && call.input.code === 'ABCdef'))
assert.equal(copied.at(-1), 'https://example.test/duel.html?d=x')
assert.equal(toasts.at(-1)?.description, 'Duel link copied · Mochi wins!')

card.run('')
await new Promise(resolve => setImmediate(resolve))

assert.ok(copied.includes('CARD'))
assert.equal(toasts.at(-1)?.description, 'Card copied')

assert.equal(typeof cleanup, 'function')
cleanup()
assert.equal(events.has('changed'), false)
