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
    record: { wins: 0, escapes: 0, streak: 0, bestStreak: 0, champions: 0, mythics: 0 },
  },
  boss: {
    name: 'The Rattlebones', depth: 6, cycle: 1, champion: false, hp: 20, maxHp: 48, elite: false, hits: 2, limit: 5, retry: false,
    trait: { id: 'plain', name: 'Steady', rule: 'escapes at 5 spins', spins: 5 },
    intro: 'Small, soft, and in your way.',
  },
  charm: null,
  drop: null,
  avgSpin: 7,
  spinPreview: null,
  winChance: 0.72,
  winPreview: null,
  queuedTurns: 0,
  mood: 'Mochi did a little wiggle.',
  lastStrike: null,
  strikeSerial: 0,
  options: { keeperName: 'You', glyphs: 'emoji' },
}
let changed = () => {}
const calls = []
const ctx = {
  id: 'side-quest',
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
      redraw: async () => calls.push('redraw'),
      evolve: async () => calls.push('evolve'),
      pet: async input => { calls.push(`pet:${input.species}`) },
      name: async input => { calls.push(`name:${input.name}`) },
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
assert.doesNotMatch(panelHost.textContent, /Evolve 0/)
assert.equal(panelHost.querySelectorAll('.vp-meter').length, 2)
assert.equal(slotHost.querySelectorAll('.vp-meter').length, 2)
assert.match(panelHost.querySelector('img.vp-pet-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.match(slotHost.querySelector('img.vp-pet-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.match(panelHost.querySelector('img.vp-boss-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.match(slotHost.querySelector('img.vp-boss-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.match(slotHost.textContent, /Cycle 1/)
assert.doesNotMatch(panelHost.textContent, /Small, soft, and in your way/)
assert.equal(panelHost.querySelector('.vp-boss-card').getAttribute('title'), 'Small, soft, and in your way.')
assert.match(panelHost.textContent, /Steady · escapes at 5 spins/)
assert.match(panelHost.textContent, /Work: edits 1 · failed tests 1/)
const ladder = panelHost.querySelector('.vp-ladder')
assert.ok(ladder)
assert.equal(ladder.getAttribute('aria-label'), 'Cycle 1 · boss 6 of 20')
assert.equal(ladder.querySelectorAll('.vp-ladder-pip').length, 20)
assert.equal(ladder.querySelectorAll('.vp-ladder-pip.is-done').length, 5)
assert.equal(ladder.querySelectorAll('.vp-ladder-pip.is-now').length, 1)
assert.equal(ladder.querySelectorAll('.vp-ladder-pip.is-elite').length, 3)
assert.equal(ladder.querySelectorAll('.vp-ladder-pip.is-champion').length, 1)
assert.equal(panelHost.querySelector('.vp-rematch'), null)

// Drop compare with stat moves and action buttons above the card.
await refresh({
  charm: { name: 'Old Bell', style: 'heavy', ability: 'jingle', secondAbility: null, boon: null, rarity: 'rare', tier: 1, power: 2, xp: 1, luck: 0.05, dropChance: 0.3, effect: '+2 power · +1 work XP · +5% hit chance', fuse: 1, redrawn: false },
  drop: { name: 'Shiny Bell', style: 'heavy', ability: 'jingle', secondAbility: 'wild', boon: null, rarity: 'epic', tier: 1, power: 3, xp: 1, luck: 0.1, dropChance: 0.07, effect: '+3 power · +1 work XP · +10% hit chance', fuse: 2, redrawn: false },
  avgSpin: 7,
  spinPreview: { now: 7, equip: 9, fuse: 8 },
  winChance: 0.72,
  winPreview: { now: 0.72, equip: 0.81, fuse: 0.78 },
  queuedTurns: 1,
})
assert.ok(panelHost.querySelector('.vp-drop-in'))
assert.ok(panelHost.querySelector('.vp-drop-in.vp-rarity-epic'))
assert.ok(panelHost.querySelector('.vp-drop-head'))
assert.equal(panelHost.querySelectorAll('.vp-burst i').length, 5)
assert.equal(panelHost.querySelectorAll('.vp-burst b').length, 5)
const equippedDetails = panelHost.querySelector('details.vp-equipped')
assert.ok(equippedDetails)
assert.equal(equippedDetails.open, false)
assert.match(equippedDetails.textContent, /Old Bell/)
assert.match(equippedDetails.textContent, /Jingle: a triple deals 4x power/)
assert.match(equippedDetails.textContent, /avg spin 7 dmg/)
assert.match(panelHost.querySelector('.vp-drop-in').textContent, /Shiny Bell/)
assert.match(panelHost.textContent, /New epic charm/)
assert.match(panelHost.textContent, /BETTER STATS/)
assert.match(panelHost.textContent, /\+1 power/)
assert.match(panelHost.textContent, /NEW ABILITY · Jingle \+ Wild/)
assert.match(panelHost.textContent, /Jingle: a triple deals 4x power/)
assert.match(panelHost.textContent, /Wild: the first reel is always a hit/)
assert.match(panelHost.textContent, /Avg spin 7 → 9 dmg if equipped · 8 if fused/)
assert.match(panelHost.textContent, /Win chance 72% → 81% if equipped · 78% if fused/)
assert.match(panelHost.textContent, /Win chance 72%/)
assert.match(panelHost.textContent, /avg spin 7 dmg/)
assert.doesNotMatch(panelHost.textContent, /Fuse for \+2 permanent power/)
assert.doesNotMatch(panelHost.textContent, /Redraw swaps it/)
assert.match(slotHost.textContent, /win 72%/)
assert.match(slotHost.textContent, /NEW EPIC CHARM/)
assert.match(slotHost.textContent, /Shiny Bell/)
assert.match(slotHost.textContent, /Win chance 72% → 81% if equipped · 78% if fused/)
assert.doesNotMatch(slotHost.textContent, /EQUIP FUSES OLD/)
assert.doesNotMatch(slotHost.textContent, /Avg spin 7/)
const dropButtons = [...panelHost.querySelectorAll('.vp-drop-in button')]
for (const label of ['Equip', 'Fuse +2', 'Redraw']) {
  assert.ok(dropButtons.some(button => button.textContent === label), label)
}
assert.match(dropButtons.find(button => button.textContent === 'Equip').getAttribute('title'), /Your old charm fuses for \+1 power/)
assert.match(dropButtons.find(button => button.textContent === 'Fuse +2').getAttribute('title'), /Fuse for \+2 permanent power/)
const redrawButton = dropButtons.find(button => button.textContent === 'Redraw')
redrawButton.click()
await new Promise(resolve => setTimeout(resolve, 20))
assert.ok(calls.includes('redraw'))
assert.match(panelHost.querySelector('.vp-drop-in').textContent, /Shiny Bell/)
await refresh({ queuedTurns: 8 })
assert.match(panelHost.textContent, /8 work turns waiting \(full\)/)
assert.match(slotHost.textContent, /8 work turns waiting \(full\)/)

// The composer pill opens the same actions in a small popover.
const menuHost = doc.createElement('div')
doc.body.append(menuHost)
const disposeMenu = render(() => contributions.pill[0].menu({ close: () => calls.push('close') }), menuHost)
assert.match(menuHost.textContent, /NEW EPIC CHARM · Shiny Bell/)
assert.match(menuHost.textContent, /Steady · escapes at 5 spins/)
assert.doesNotMatch(menuHost.textContent, /Small, soft, and in your way/)
assert.ok(menuHost.querySelector('[title="Small, soft, and in your way."]'))
assert.match(menuHost.textContent, /8 work turns waiting \(full\)/)
assert.match(menuHost.textContent, /Avg spin 7 → 9 dmg if equipped · 8 if fused/)
assert.match(menuHost.textContent, /Win chance 72% → 81% if equipped · 78% if fused/)
assert.doesNotMatch(menuHost.textContent, /Equip fuses old \+1/)
assert.doesNotMatch(menuHost.textContent, /Redraw swaps it/)
const menuEquip = [...menuHost.querySelectorAll('button')].find(button => button.textContent === 'Equip')
assert.match(menuEquip.getAttribute('title'), /Your old charm fuses for \+1 power/)
const menuFuse = [...menuHost.querySelectorAll('button')].find(button => button.textContent === 'Fuse +2')
assert.match(menuFuse.getAttribute('title'), /Fuse for \+2 permanent power/)
assert.ok([...menuHost.querySelectorAll('button')].some(button => button.textContent === 'Redraw'))
menuFuse.click()
assert.ok(calls.includes('fuse'))
assert.ok(calls.includes('close'))
disposeMenu()

// A redrawn charm shows its used mark instead of a second redraw button.
await refresh({ drop: { ...state.drop, redrawn: true } })
assert.match(panelHost.querySelector('.vp-drop-in').textContent, /Redraw used/)
assert.equal(panelHost.querySelector('.vp-drop-in [title="This charm was already redrawn."]').textContent, 'Redraw used')
assert.ok(![...panelHost.querySelectorAll('button')].some(button => button.textContent === 'Redraw'))

// Mythic glow, evolve cue and champion splash with cycle accent.
await refresh({
  pet: { ...state.pet, level: 15, stage: 'elder', canEvolve: true },
  boss: { ...state.boss, depth: 20, cycle: 1, champion: true },
  charm: { name: 'Old Bell', style: 'heavy', ability: 'jingle', secondAbility: null, boon: null, rarity: 'mythic', tier: 2, power: 3, xp: 1, luck: 0.1, dropChance: 0.001, effect: '+3 power · +1 work XP · +10% hit chance', fuse: 4 },
  drop: null,
  winPreview: null,
  queuedTurns: 0,
  strikeSerial: 1,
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
    bossName: 'The Bone King',
    bossDepth: 20,
    bossStartHp: 50,
    bossMaxHp: 50,
    spinLimit: 3,
    rolls: 3,
    rounds: [
      { damage: 8, reels: [true, false, false], note: 'CHARM: first reel hit', hp: 42 },
      { damage: 10, reels: [true, true, false], note: null, hp: 32 },
      { damage: 32, reels: [true, true, true], note: 'CHARM: triple x4', hp: 0 },
    ],
    medals: [],
    warmUp: false,
    moment: { kind: 'boss-down', boss: 'The Bone King', nextBoss: 'The Sleepy Zombie', elite: true, champion: true, cycle: 1, depth: 21, mythic: null },
  },
})
assert.ok(panelHost.querySelector('.vp-mythic'))
assert.ok(panelHost.querySelector('.vp-champion'))
assert.ok(panelHost.querySelector('.vp-evolve-ready'))
assert.ok(panelHost.querySelector('.vp-splash'))
assert.match(panelHost.querySelector('.vp-splash').textContent, /Cycle 2 begins/)
assert.match(panelHost.querySelector('.vp-splash').textContent, /Charms from Cycle 2 are stronger/)
assert.doesNotMatch(panelHost.textContent, /Last: 3 spins · 50 dmg/)
assert.doesNotMatch(panelHost.textContent, /✦ JACKPOT! 4x POWER ✦/)
assert.ok(panelHost.querySelector('.vp-stage'))
assert.equal(panelHost.querySelectorAll('.vp-stage-frame').length, 3)
assert.equal(panelHost.querySelectorAll('.vp-stage-frame.is-jackpot').length, 1)
const stageFrames = panelHost.querySelectorAll('.vp-stage-frame')
assert.equal(stageFrames[0].querySelector('.vp-spin-pips').getAttribute('aria-label'), 'Spin 1 of 3')
assert.equal(stageFrames[0].querySelectorAll('.vp-spin-pip').length, 3)
assert.equal(stageFrames[0].querySelectorAll('.vp-spin-pip.is-now').length, 1)
assert.match(stageFrames[0].textContent, /HIT 8/)
assert.match(stageFrames[0].textContent, /42\/50 HP/)
assert.doesNotMatch(stageFrames[0].textContent, /Spin 1 of 3|spins left|WILD locked/)
assert.equal(stageFrames[0].querySelector('.vp-trigger'), null)
assert.equal(stageFrames[1].querySelector('.vp-spin-pips').getAttribute('aria-label'), 'Spin 2 of 3')
assert.match(stageFrames[1].textContent, /HIT 10/)
assert.match(stageFrames[1].textContent, /32\/50 HP/)
assert.doesNotMatch(stageFrames[1].textContent, /Spin 2 of 3|spins left/)
assert.equal(stageFrames[2].querySelector('.vp-spin-pips').getAttribute('aria-label'), 'Spin 3 of 3 · final spin')
assert.match(stageFrames[2].textContent, /HIT 32.*JACKPOT!/)
assert.match(stageFrames[2].textContent, /JINGLE ×4/)
assert.match(stageFrames[2].textContent, /0\/50 HP/)
assert.doesNotMatch(stageFrames[2].textContent, /TRIPLE!|BOSS DOWN|Spin 3 of 3|spins left/)
assert.equal(panelHost.querySelectorAll('.vp-final-spin').length, 1)
assert.ok(panelHost.querySelector('.vp-stage-frame.is-final .vp-final-spin'))
assert.equal(panelHost.querySelectorAll('.vp-stage-frame.is-last').length, 1)
assert.match(panelHost.textContent, /LEVEL UP · Lv\.15/)
assert.ok(panelHost.querySelector('.vp-slot--normal'))
assert.ok(slotHost.querySelector('.vp-slot--compact'))
assert.ok(panelHost.querySelector('.vp-slot.is-triple'))
assert.ok(panelHost.querySelector('.vp-trigger'))
assert.ok(panelHost.querySelector('.vp-jackpot'))
assert.match(panelHost.textContent, /JINGLE ×4/)
assert.equal(panelHost.querySelectorAll('.vp-stage-frame .vp-slot').length, 3)
assert.equal(panelHost.querySelectorAll('.vp-slot.is-critical').length, 1)
assert.ok(panelHost.querySelector('.vp-stage-frame.is-last .vp-slot.is-critical'))
assert.equal(panelHost.querySelectorAll('.vp-stage-frame:not(.is-last) .vp-slot.is-critical').length, 0)
assert.equal(panelHost.querySelectorAll('.vp-stage-boss').length, 3)
assert.ok(panelHost.querySelector('.vp-stage-frame.is-last .vp-stage-boss.is-down'))
assert.match(panelHost.querySelector('.vp-stage-boss').getAttribute('src'), /^data:image\/svg\+xml;base64,/)
assert.equal(panelHost.querySelectorAll('.vp-slot-face').length, 3 * 15)
assert.ok(panelHost.querySelector('.vp-pet-react.vp-react-sparkle'))
assert.ok(panelHost.querySelector('.vp-boss-shake'))
assert.ok(panelHost.querySelector('.vp-replay'))
const splashBefore = panelHost.querySelector('.vp-splash')
panelHost.querySelector('.vp-replay').click()
assert.ok(panelHost.querySelector('.vp-slot'))
assert.equal(panelHost.querySelectorAll('.vp-stage-frame').length, 3)
assert.equal(panelHost.querySelector('.vp-splash'), splashBefore)
const stageBeforeClick = panelHost.querySelector('.vp-stage')
panelHost.querySelector('.vp-stage-click').click()
await new Promise(resolve => setTimeout(resolve, 20))
assert.notEqual(panelHost.querySelector('.vp-stage'), stageBeforeClick)
assert.ok(slotHost.querySelector('.vp-champion-down'))
assert.ok(slotHost.querySelector('.vp-band-moment.vp-champion-down'))
assert.match(slotHost.textContent, /CHAMPION DOWN · The Bone King · Cycle 2 begins/)
assert.match(slotHost.textContent, /3 spins · 50 dmg/)
assert.match(slotHost.textContent, /✦ JACKPOT! 4x POWER ✦/)
assert.match(slotHost.querySelector('.vp-pet-sprite').getAttribute('src'), /^data:image\/svg\+xml;base64,/)

// A near-miss escape, a rematch badge and a hot streak keep the next turn close.
await refresh({
  pet: { ...state.pet, level: 2, stage: 'baby', canEvolve: false, record: { ...state.pet.record, streak: 5 } },
  boss: { ...state.boss, depth: 7, cycle: 1, champion: false, elite: false, hp: 132, maxHp: 132, limit: 6, hits: 0, retry: true, trait: { id: 'slippery', name: 'Slippery', rule: 'escapes at 4 spins', spins: 4 } },
  charm: null,
  drop: null,
  queuedTurns: 0,
  strikeSerial: 2,
  lastStrike: {
    damage: 32,
    reels: [false, false, false],
    style: 'heavy',
    note: null,
    xp: 1,
    leveled: false,
    evolved: false,
    form: null,
    killed: false,
    escaped: true,
    bossName: 'The Flame Skull',
    bossDepth: 7,
    bossStartHp: 132,
    bossMaxHp: 132,
    spinLimit: 4,
    rolls: 4,
    rounds: [
      { damage: 25, reels: [true, false, false], note: null, hp: 107 },
      { damage: 25, reels: [false, true, true], note: null, hp: 82 },
      { damage: 25, reels: [true, true, false], note: null, hp: 57 },
      { damage: 0, reels: [false, false, false], note: null, hp: 57 },
    ],
    medals: [],
    warmUp: false,
    moment: { kind: 'escape', boss: 'The Flame Skull', hpLeft: 5 },
  },
})
assert.ok(panelHost.querySelector('.vp-rematch'))
assert.match(panelHost.querySelector('.vp-rematch').textContent, /REMATCH \+2/)
assert.doesNotMatch(panelHost.querySelector('.vp-boss-card').textContent, /\(rematch \+2 spins\)/)
assert.ok(panelHost.querySelector('.vp-so-close'))
assert.ok(slotHost.querySelector('.vp-so-close'))
assert.match(panelHost.querySelector('.vp-boss-card .vp-ladder').getAttribute('aria-label'), /Cycle 1 · boss 7 of 20/)
assert.ok(panelHost.querySelector('.vp-pet-react.vp-streak-2'))
assert.ok(slotHost.querySelector('.vp-pet-react.vp-streak-2'))


// A brand-new save gets the welcome card with species buttons and a name field.
await refresh({
  pet: { ...state.pet, name: '', level: 1, stage: 'baby', glyph: '🦊', xp: 0, threshold: 4, canChangeSpecies: true, canEvolve: false },
  charm: null,
  drop: null,
  queuedTurns: 0,
  lastStrike: null,
  boss: { ...state.boss, depth: 1, cycle: 1, hp: 36, maxHp: 36, limit: 5, trait: { id: 'plain', name: 'Steady', rule: 'escapes at 5 spins', spins: 5 } },
})
assert.ok(panelHost.querySelector('.vp-starter'))
assert.equal(panelHost.querySelectorAll('.vp-species').length, 3)
assert.match(panelHost.textContent, /Make a new friend/)
assert.match(panelHost.textContent, /warm-up win with a rare or better charm/)
const owlButton = [...panelHost.querySelectorAll('.vp-species')].find(button => button.textContent.includes('Owl'))
owlButton.click()
assert.ok(calls.includes('pet:owl'))
const nameInput = panelHost.querySelector('.vp-name-input')
nameInput.value = 'Miso'
nameInput.dispatchEvent(new window.Event('input', { bubbles: true }))
panelHost.querySelector('.vp-starter form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
assert.ok(calls.includes('name:Miso'))

// ASCII option falls back to the glyph and hides sprite images.
state.options = { ...state.options, glyphs: 'ascii' }
await refresh({ pet: { ...state.pet, canChangeSpecies: false, name: 'Miso' } })
assert.equal(panelHost.querySelector('img.vp-pet-sprite'), null)
assert.equal(slotHost.querySelector('img.vp-pet-sprite'), null)
assert.equal(panelHost.querySelector('img.vp-boss-sprite'), null)
assert.equal(slotHost.querySelector('img.vp-boss-sprite'), null)

cleanup()
console.log('gui render test passed')
