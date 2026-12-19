// Smoke-renders the Desktop GUI through real Solid and happy-dom, then checks
// the visual hooks: pixel sprites, meters, drop compare, champion splash and
// cycle accent. Run after `npm run build:gui`.
import assert from 'node:assert/strict'
import Module from 'node:module'
import { createRequire } from 'node:module'

import { Window } from 'happy-dom'

const window = new Window({ url: 'https://example.test/' })
const doc = window.document

for (const key of ['window', 'document', 'navigator', 'Node', 'Element', 'HTMLElement', 'Text', 'Comment', 'SVGElement', 'Event', 'CustomEvent', 'MutationObserver']) {
  if (!(key in globalThis)) Object.defineProperty(globalThis, key, { value: key === 'window' ? window : key === 'document' ? doc : window[key], configurable: true })
}
if (!globalThis.requestAnimationFrame) globalThis.requestAnimationFrame = cb => setTimeout(cb, 0)

const require = createRequire(import.meta.url)
const { render } = require('solid-js/web')
const tokens = { command: {}, pill: {}, panel: {}, slot: {} }
const contributions = { pill: [], panel: [], slot: [], command: [] }
let state = {
  pet: {
    species: 'fox', name: 'Mochi', stage: 'baby', glyph: '🦊', level: 2, power: 8, xp: 4, threshold: 15,
    evolutions: 0, evolvedPower: 0, keepsakes: 0, canEvolve: false, canChangeSpecies: false,
  },
  boss: { name: 'The Dust Bunny', depth: 6, cycle: 1, champion: false, hp: 20, maxHp: 48, elite: false, hits: 2, limit: 5, retry: false },
  charm: null,
  drop: null,
  queuedTurn: false,
  mood: 'Mochi did a little wiggle.',
  lastStrike: null,
  options: { keeperName: 'You', glyphs: 'emoji' },
}
let changed = () => {}
const calls = []
const ctx = {
  id: 'vibe-pets',
  add(token, contribution) {
    if (token === tokens.command) contributions.command.push(contribution)
    if (token === tokens.pill) contributions.pill.push(contribution)
    if (token === tokens.panel) contributions.panel.push(contribution)
    if (token === tokens.slot) contributions.slot.push(contribution)
  },
  client: {
    rpc: () => ({
      getState: async () => JSON.parse(JSON.stringify(state)),
      equip: async () => calls.push('equip'),
      fuse: async () => calls.push('fuse'),
      discard: async () => calls.push('discard'),
      evolve: async () => calls.push('evolve'),
      pet: async () => undefined,
      name: async () => undefined,
      card: async () => ({ card: '', footer: '', link: null, code: null }),
      duel: async () => ({ ok: true, text: '', summary: '', code: null, link: null }),
      events: { on: (name, handler) => { changed = handler; return () => {} } },
    }),
  },
  sessions: { current: () => ({ id: 'ses_test', location: { directory: 'D:\\repo' } }) },
  layout: { open: () => {} },
  toast: { show: () => {} },
  system: { copy: async () => undefined },
}
const load = Module._load
Module._load = function (request, ...rest) {
  if (request === '@opencode/plugin/gui') {
    return { Plugin: { define: plugin => plugin }, Command: tokens.command, ComposerPill: tokens.pill, Panel: tokens.panel, Slot: tokens.slot }
  }
  if (request === '@opencode/plugin/rpc') return { Rpc: { define: definition => definition } }
  return load.call(this, request, ...rest)
}
let definition
try {
  definition = require('../dist/gui-experimental.cjs').default
} finally {
  Module._load = load
}
const cleanup = definition.setup(ctx)
await new Promise(resolve => setImmediate(resolve))

assert.equal(contributions.panel.length, 1)
assert.equal(contributions.slot.length, 1)
const panelHost = doc.createElement('div')
const slotHost = doc.createElement('div')
doc.body.append(panelHost, slotHost)
render(() => contributions.panel[0].render(), panelHost)
render(() => contributions.slot[0].render({ active: true }), slotHost)

async function refresh(next) {
  state = JSON.parse(JSON.stringify({ ...state, ...next }))
  changed()
  await new Promise(resolve => setTimeout(resolve, 20))
}

assert.match(panelHost.textContent, /Mochi the Fox/)
assert.match(panelHost.textContent, /Evolve 0/)
assert.equal(panelHost.querySelectorAll('.vp-meter').length, 2)
assert.equal(slotHost.querySelectorAll('.vp-meter').length, 2)
assert.match(panelHost.querySelector('img.vp-pet-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.match(slotHost.querySelector('img.vp-pet-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.match(slotHost.textContent, /Cycle 1/)

// Drop compare with stat moves and action buttons above the card.
await refresh({
  charm: { name: 'Old Bell', style: 'heavy', ability: 'jingle', secondAbility: null, boon: null, rarity: 'rare', tier: 1, power: 2, xp: 1, luck: 0.05, dropChance: 0.3, effect: '+2 power · +1 work XP · +5% hit chance', fuse: 1 },
  drop: { name: 'Shiny Bell', style: 'heavy', ability: 'jingle', secondAbility: 'wild', boon: null, rarity: 'epic', tier: 1, power: 3, xp: 1, luck: 0.1, dropChance: 0.07, effect: '+3 power · +1 work XP · +10% hit chance', fuse: 2 },
})
assert.ok(panelHost.querySelector('.vp-drop-in'))
assert.match(panelHost.textContent, /New epic charm/)
assert.match(panelHost.textContent, /UPGRADE/)
assert.match(panelHost.textContent, /\+1 power/)
assert.match(panelHost.textContent, /New ability/i)
assert.match(panelHost.textContent, /Fuse for \+2 permanent power/)
for (const label of ['Equip', 'Fuse +2', 'Discard']) {
  assert.ok([...panelHost.querySelectorAll('button')].some(button => button.textContent === label), label)
}
assert.match(panelHost.querySelector('.vp-drop-in').textContent, /Shiny Bell/)

// Mythic glow, evolve cue and champion splash with cycle accent.
await refresh({
  pet: { ...state.pet, level: 15, stage: 'elder', canEvolve: true },
  boss: { ...state.boss, depth: 20, cycle: 1, champion: true },
  charm: { name: 'Old Bell', style: 'heavy', ability: 'jingle', secondAbility: null, boon: null, rarity: 'mythic', tier: 2, power: 3, xp: 1, luck: 0.1, dropChance: 0.001, effect: '+3 power · +1 work XP · +10% hit chance', fuse: 4 },
  drop: null,
  lastStrike: {
    damage: 50,
    reels: [true, true, true],
    style: 'heavy',
    note: 'CHARM: triple x4',
    xp: 6,
    leveled: true,
    evolved: false,
    form: null,
    killed: true,
    escaped: false,
    bossName: 'The Last Treat',
    bossStartHp: 50,
    bossMaxHp: 50,
    rolls: 3,
    rounds: [
      { damage: 8, reels: [true, false, false], note: null, hp: 42 },
      { damage: 10, reels: [true, true, false], note: null, hp: 32 },
      { damage: 32, reels: [true, true, true], note: 'CHARM: triple x4', hp: 0 },
    ],
    moment: { kind: 'boss-down', boss: 'The Last Treat', nextBoss: 'The Dust Bunny', elite: true, champion: true, cycle: 1, depth: 21, mythic: null },
  },
})
assert.ok(panelHost.querySelector('.vp-mythic'))
assert.ok(panelHost.querySelector('.vp-champion'))
assert.ok(panelHost.querySelector('.vp-evolve-ready'))
assert.ok(panelHost.querySelector('.vp-splash'))
assert.match(panelHost.querySelector('.vp-splash').textContent, /Cycle 2 begins/)
assert.match(panelHost.querySelector('.vp-splash').textContent, /tier 2/)
assert.match(panelHost.textContent, /Last: 3 rolls · 50 dmg/)
assert.match(panelHost.textContent, /✦✦✦ TRIPLE! ✦✦✦/)
assert.equal(panelHost.querySelectorAll('.vp-round').length, 3)
assert.match(panelHost.querySelectorAll('.vp-round')[2].textContent, /R3.*HIT 32/)
assert.match(panelHost.textContent, /LEVEL UP · Lv\.15/)
assert.ok(slotHost.querySelector('.vp-champion-down'))
assert.ok(slotHost.querySelector('.vp-band-moment.vp-champion-down'))
assert.match(slotHost.textContent, /CHAMPION DOWN · The Last Treat · Cycle 2 begins/)
assert.match(slotHost.textContent, /3 rolls · 50 dmg/)
assert.match(slotHost.querySelector('.vp-pet-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)

// ASCII option falls back to the glyph and hides sprite images.
state.options = { ...state.options, glyphs: 'ascii' }
await refresh({})
assert.equal(panelHost.querySelector('img.vp-pet-sprite'), null)
assert.equal(slotHost.querySelector('img.vp-pet-sprite'), null)

cleanup()
console.log('gui render test passed')
