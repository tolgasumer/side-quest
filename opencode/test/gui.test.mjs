import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const initPath = fileURLToPath(new URL('../gui/init.js', import.meta.url))
const spritesDir = fileURLToPath(new URL('../gui/sprites/', import.meta.url))

function clone(value) {
  return JSON.parse(JSON.stringify(value))
}

function initialState() {
  return {
    pet: {
      species: 'fox',
      name: 'Mochi',
      stage: 'young',
      glyph: '🦊',
      level: 7,
      power: 18,
      xp: 4,
      threshold: 20,
      evolutions: 1,
      evolvedPower: 6,
      keepsakes: 3,
      canEvolve: false,
      canChangeSpecies: false,
      record: { wins: 12, escapes: 1, streak: 3, bestStreak: 4, champions: 0, mythics: 0 },
    },
    boss: {
      name: 'The Stone Hand',
      depth: 8,
      cycle: 1,
      champion: false,
      hp: 120,
      maxHp: 150,
      elite: false,
      hits: 3,
      limit: 12,
      retry: 0,
      trait: { name: 'Steady', rule: 'escapes at 5 misses' },
      intro: 'A big rocky hand.',
    },
    charm: {
      name: 'Lucky Bell',
      style: 'precise',
      ability: 'guard',
      secondAbility: 'snack',
      boon: 'bounty',
      rarity: 'rare',
      tier: 2,
      power: 4,
      xp: 1,
      luck: 0.2,
      dropChance: 0.05,
      effect: 'A cheerful bell.',
      fuse: 5,
      redrawn: false,
    },
    drop: {
      name: 'Bright Feather',
      style: 'heavy',
      ability: 'mark',
      secondAbility: null,
      boon: null,
      rarity: 'epic',
      tier: 2,
      power: 6,
      xp: 2,
      luck: 0.25,
      dropChance: 0.02,
      effect: 'A shiny feather.',
      fuse: 6,
      redrawn: false,
    },
    avgSpin: 18,
    spinPreview: { now: 18, equip: 20, fuse: 21 },
    winChance: 0.5,
    winPreview: { now: 0.5, equip: 0.6, fuse: 0.7 },
    queuedTurns: 2,
    strikeSerial: 0,
    playtest: false,
    mood: 'Mochi is ready.',
    greeting: null,
    lastStrike: null,
    options: { keeperName: 'Tolga', glyphs: 'emoji' },
  }
}

function makeStrike() {
  return {
    damage: 42,
    reels: [true, true, true],
    style: 'precise',
    note: null,
    xp: 16,
    leveled: true,
    evolved: false,
    form: null,
    killed: true,
    escaped: false,
    bossName: 'The Stone Hand',
    bossDepth: 8,
    bossStartHp: 150,
    bossMaxHp: 150,
    spinLimit: 2,
    rolls: 2,
    rounds: [
      { damage: 18, reels: [true, true, false], note: 'two hits x3', hp: 132 },
      { damage: 24, reels: [true, true, true], note: 'triple x4', hp: 108 },
    ],
    medals: ['clutch'],
    warmUp: false,
    moment: {
      kind: 'boss-down',
      champion: false,
      elite: false,
      cycle: 1,
      boss: 'The Stone Hand',
      nextBoss: 'The Sleepy Ogre',
      mythic: null,
    },
  }
}

function makeUi() {
  const textNode = (content, props) => ({ type: 'text', text: String(content), props: props || {}, children: [] })
  const single = type => props => ({ type, props: props || {}, children: [] })
  const container = type => (props, children) => ({ type, props: props || {}, children: children || [] })

  return {
    text: textNode,
    badge: props => ({ type: 'badge', text: props && props.text, props: props || {}, children: [] }),
    button: props => ({ type: 'button', text: props && props.text, props: props || {}, children: [] }),
    progressBar: single('progressBar'),
    loader: single('loader'),
    divider: single('divider'),
    collapsible: container('collapsible'),
    row: container('row'),
    col: container('col'),
    frame: container('frame'),
    box: container('box'),
    image: (props, fallback) => ({
      type: 'image',
      props: props || {},
      children: Array.isArray(fallback) ? fallback.filter(Boolean) : fallback ? [fallback] : [],
    }),
  }
}

function walk(node, out = []) {
  if (!node) return out
  out.push(node)
  for (const child of node.children || []) walk(child, out)
  return out
}

function allText(node) {
  return walk(node)
    .map(entry => {
      if (entry.type === 'text') return entry.text
      if (entry.type === 'badge' || entry.type === 'button') return entry.text || ''
      return (entry.props && entry.props.title) || ''
    })
    .filter(Boolean)
    .join('\n')
}

function allButtonText(node) {
  return walk(node)
    .filter(entry => entry.type === 'button')
    .map(entry => entry.text)
}

function findButton(node, label) {
  return walk(node).find(entry => entry.type === 'button' && entry.text === label)
}

function findBadge(node, label) {
  return walk(node).find(entry => entry.type === 'badge' && entry.text === label)
}

function findKey(node, key) {
  return walk(node).find(entry => entry.props && entry.props.key === key)
}

function makeSignal() {
  const listeners = new Set()
  let version = 0
  let once = []
  return {
    Connect(callback) {
      listeners.add(callback)
      return { Connected: true, Disconnect() { listeners.delete(callback) } }
    },
    Once(callback) {
      once.push(callback)
      return { Connected: true, Disconnect() {} }
    },
    Wait() {
      return new Promise(resolve => once.push(resolve))
    },
    Fire(...args) {
      version += 1
      for (const callback of [...listeners]) callback(...args)
      const pending = once
      once = []
      for (const callback of pending) callback(...args)
    },
    Version() {
      return version
    },
    fire(...args) {
      this.Fire(...args)
    },
  }
}

const flush = async (turns = 6) => {
  for (let index = 0; index < turns; index += 1) await new Promise(resolve => setImmediate(resolve))
}

const state = initialState()
const rpcCalls = []
const playtestCalls = []
const playtestInfo = {
  turns: [
    { id: 'small', label: 'Small turn', hint: 'Edit only · 1 XP' },
    { id: 'test', label: 'Test turn', hint: 'Passing test · 2 XP' },
    { id: 'commit', label: 'Commit turn', hint: 'Commit · 3 XP' },
    { id: 'mixed', label: 'Mixed turn', hint: 'Mixed work · capped at 6 XP' },
  ],
  profiles: [
    { id: 'fresh', label: 'Fresh pet', hint: 'New pet.' },
    { id: 'mid', label: 'Mid game', hint: 'Mochi at Lv.8.' },
    { id: 'elder', label: 'Evolve ready', hint: 'Lv.15 Elder.' },
    { id: 'champion', label: 'Champion boss', hint: 'The Bone King.' },
    { id: 'cycle2', label: 'Cycle 2 boss', hint: 'Frosted boss.' },
  ],
  scenarios: [
    { id: 'normal-win', label: 'Normal win', hint: 'Win and drop.', group: 'Fight' },
    { id: 'jackpot-4x', label: '4x jackpot', hint: 'Jingle triple.', group: 'Fight' },
    { id: 'jackpot-5x', label: '5x jackpot', hint: 'Jingle + Giant triple.', group: 'Fight' },
    { id: 'evolve', label: 'Evolve star', hint: 'Show the rising star.', group: 'Progress' },
    { id: 'streak-10', label: 'Streak 10', hint: 'Ten wins in a row.', group: 'Progress' },
    { id: 'queued', label: 'Queued turns', hint: 'Two turns banked.', group: 'State' },
  ],
}
const toasts = []
const copied = []
const opened = []
const toggles = []
const popoverClosed = []
const dialogPrompts = []
const delayTasks = new Map()
const waits = []
const spawnErrors = []
let delayId = 0
let reducedMotion = true
let dialogAnswer = null

const task = {
  spawn(callback, ...args) {
    Promise.resolve()
      .then(() => callback(...args))
      .catch(error => spawnErrors.push(error))
    return { cancel() {} }
  },
  defer(callback, ...args) {
    return task.spawn(callback, ...args)
  },
  delay(seconds, callback, ...args) {
    const id = ++delayId
    const handle = { cancel() { delayTasks.delete(id) } }
    delayTasks.set(id, { seconds, callback, args, handle })
    return handle
  },
  wait(seconds) {
    return new Promise(resolve => waits.push({ seconds: seconds || 0, resolve }))
  },
  cancel(handle) {
    if (handle && typeof handle.cancel === 'function') handle.cancel()
  },
}

async function fakeRpc(method, input = {}) {
  rpcCalls.push({ method, input })
  if (method === 'getState') return clone(state)
  if (method === 'pet') {
    state.pet.species = input.species
    state.pet.glyph = { cat: '🐱', fox: '🦊', owl: '🦉' }[input.species] || '🐾'
    return {}
  }
  if (method === 'name') {
    state.pet.name = input.name
    return {}
  }
  if (method === 'equip' || method === 'fuse' || method === 'redraw') {
    state.drop = null
    return {}
  }
  if (method === 'evolve') {
    state.pet.evolutions += 1
    state.pet.canEvolve = false
    return {}
  }
  if (method === 'card') return { card: 'CARD', footer: 'FOOT', link: 'LINK', code: 'CODE' }
  if (method === 'duel') {
    return input.code === ''
      ? { ok: true, text: 'duel intro', summary: 'Duel code ready', code: 'DUELCODE', link: null }
      : { ok: true, text: 'Mochi wins!', summary: 'Mochi wins!', code: null, link: 'https://example.test/duel.html?d=x' }
  }
  throw new Error(`Unexpected RPC method: ${method}`)
}

const services = {
  Layout: {
    TogglePanel(id) { toggles.push(id) },
    OpenPanel(id) { opened.push(id) },
  },
  Server: {
    async RpcAsync(rpcId, method, input) {
      if (rpcId === 'side-quest') {
        const output = await fakeRpc(method, input || {})
        const body = { output }
        return { ok: true, status: 200, json: body, text: JSON.stringify(body) }
      }
      if (rpcId === 'side-quest-playtest') {
        playtestCalls.push({ method, input: input || {} })
        const output = method === 'info' ? clone(playtestInfo) : {}
        const body = { output }
        return { ok: true, status: 200, json: body, text: JSON.stringify(body) }
      }
      throw new Error(`Unexpected RPC id: ${rpcId}`)
    },
  },
  Toast: {
    Info(title, description) { toasts.push({ kind: 'info', title, description }) },
    Success(title, description) { toasts.push({ kind: 'success', title, description }) },
    Error(title, description) { toasts.push({ kind: 'error', title, description }) },
  },
  System: {
    CopyText(value) { copied.push(value) },
  },
  Dialog: {
    async PromptAsync(options) {
      dialogPrompts.push(options)
      return dialogAnswer
    },
  },
  Popover: {
    Close() { popoverClosed.push(true) },
  },
  App: {
    ReducedMotion() { return reducedMotion },
  },
}

const slots = []
const panels = []
const pills = []
const commands = []
const refreshes = []
const focusChanged = makeSignal()
const disposing = makeSignal()

function contribution(list, spec, name) {
  list.push(spec)
  return {
    Refresh() { refreshes.push(name) },
    Withdraw() {},
  }
}

const ctx = {
  id: 'side-quest',
  half: 'window',
  contract: '1.23',
  options: {},
  CreateSignal: makeSignal,
  Disposing: disposing,
  FocusChanged: focusChanged,
  GetService(name) {
    const service = services[name]
    assert.ok(service, `Unexpected service: ${name}`)
    return service
  },
  AddSlot(spec) { return contribution(slots, spec, 'slot') },
  AddPanel(spec) { return contribution(panels, spec, 'panel') },
  AddComposerPill(spec) { return contribution(pills, spec, 'pill') },
  AddCommand(spec) { return contribution(commands, spec, 'command') },
}

globalThis.task = task

const code = readFileSync(initPath, 'utf8')
const module = { exports: {} }
const loader = new Function('require', 'module', 'exports', code)
loader(
  id => {
    if (id === '@opencode/plugin') return { contract: '1.23', defineWindow: setup => ({ setup }) }
    if (id === '@opencode/ui') return makeUi()
    throw new Error(`Unexpected require: ${id}`)
  },
  module,
  module.exports,
)

assert.equal(typeof module.exports.setup, 'function')

// Every pet form and cycle boss ships an SVG sprite beside the GUI plugin.
for (const species of ['cat', 'fox', 'owl']) {
  for (const stage of ['baby', 'young', 'adult', 'elder']) {
    assert.ok(existsSync(`${spritesDir}${species}-${stage}.svg`), `missing GUI sprite ${species}-${stage}.svg`)
  }
}
for (let depth = 1; depth <= 20; depth += 1) {
  const file = `boss-${String(depth).padStart(2, '0')}.svg`
  assert.ok(existsSync(`${spritesDir}${file}`), `missing GUI sprite ${file}`)
}

module.exports.setup(ctx)
await flush()

assert.deepEqual(spawnErrors, [])
assert.equal(slots.length, 1)
assert.equal(slots[0].id, 'band')
assert.equal(slots[0].at, 'session.header')
assert.equal(panels.length, 1)
assert.equal(panels[0].id, 'pets')
assert.equal(panels[0].title, 'Side Quest')
assert.equal(panels[0].width, 360)
assert.deepEqual(panels[0].mobile, { title: 'Side Quest', order: 10, kind: 'tab' })
assert.equal(pills.length, 1)
assert.equal(pills[0].id, 'band')
assert.equal(commands.length, 2)
assert.deepEqual(commands.map(entry => entry.slash.name), ['pets', 'card'])
assert.equal(delayTasks.size, 1)
assert.ok(rpcCalls.some(call => call.method === 'getState'))

const view = {
  dark: true,
  reducedMotion: false,
  Memo: (_key, _version, build) => build(),
  Handler: callback => callback,
}

const pets = commands.find(entry => entry.id === 'pets')
const card = commands.find(entry => entry.id === 'card')

// The pill reflects the current pet, cue and tone.
{
  const pill = pills[0].show({})
  assert.match(pill.label, /^🦊 Mochi · Lv\.7 · charm ready$/)
  assert.equal(pill.tone, 'warning')
}

// The header band shows pet and boss sprites at a glance and opens the panel.
{
  const band = slots[0].render(view, { active: true })
  assert.ok(band)
  const text = allText(band)
  assert.match(text, /Mochi the Fox/)
  assert.match(text, /The Stone Hand/)
  assert.match(text, /NEW CHARM/)
  assert.ok(walk(band).some(entry => entry.type === 'image' && entry.props.src === 'sprites/fox-young.svg'))
  assert.ok(walk(band).some(entry => entry.type === 'image' && entry.props.src === 'sprites/boss-08.svg'))
  assert.equal(slots[0].render(view, { active: false }), null)
  band.props.onPress()
  assert.deepEqual(toggles, ['pets'])
}

// The full panel shows pet, boss, charm, fight history and drop actions.
{
  const panel = panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  const text = allText(panel)
  assert.match(text, /Side Quest/)
  assert.match(text, /Lv\.7 · power 18/)
  assert.match(text, /Mochi is ready\./)
  assert.match(text, /The Stone Hand/)
  assert.match(text, /Win chance 50%/)
  assert.match(text, /Lucky Bell/)
  assert.match(text, /Bright Feather/)
  assert.match(text, /NEW EPIC CHARM/)
  assert.match(text, /BETTER STATS/)
  assert.match(text, /NEW ABILITY · Mark/)
  assert.match(text, /NO BOON/)
  assert.match(text, /Avg spin 18 → 20 dmg if equipped · 21 if fused/)
  assert.match(text, /Win chance 50% → 60% if equipped · 70% if fused/)
  const buttons = allButtonText(panel)
  assert.ok(buttons.includes('Equip'))
  assert.ok(buttons.includes('Fuse +6'))
  assert.ok(buttons.includes('Redraw'))
  assert.match(text, /WIN STREAK ×3/)
  assert.ok(findKey(panel, 'streak-glow'))
  assert.ok(walk(panel).some(entry => entry.type === 'image' && entry.props.src === 'sprites/fox-young.svg'))
  assert.ok(walk(panel).some(entry => entry.type === 'image' && entry.props.src === 'sprites/boss-08.svg'))
  const equipped = walk(panel).find(entry => entry.type === 'collapsible')
  assert.ok(equipped)
  assert.equal(equipped.props.open, false)
  const before = refreshes.filter(name => name === 'panel').length
  equipped.props.onToggle({ open: true })
  assert.ok(refreshes.filter(name => name === 'panel').length > before)
  const openedPanel = panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  assert.equal(walk(openedPanel).find(entry => entry.type === 'collapsible').props.open, true)

  const equipButton = findButton(panel, 'Equip')
  assert.ok(equipButton)
  equipButton.props.onPress()
  await flush()
  assert.ok(rpcCalls.some(call => call.method === 'equip'))
}

// Restore a drop for fuse, redraw and the pill menu.
const restoreDrop = async () => {
  state.drop = clone(initialState().drop)
  focusChanged.Fire(true)
  await flush()
}

await restoreDrop()
{
  const menu = pills[0].renderMenu(view, {})
  assert.match(allText(menu), /Bright Feather/)
  const open = findButton(menu, 'Open pet panel')
  assert.ok(open)
  open.props.onPress()
  assert.deepEqual(opened, ['pets'])
  assert.equal(popoverClosed.length, 1)
  const fuse = findButton(menu, 'Fuse +6')
  await fuse.props.onPress()
  await flush()
  assert.ok(rpcCalls.some(call => call.method === 'fuse'))
}

await restoreDrop()
await pets.run('redraw')
assert.ok(rpcCalls.some(call => call.method === 'redraw'))
assert.equal(delayTasks.size, 1)

// Pet actions and naming.
await pets.run('pet owl')
assert.ok(rpcCalls.some(call => call.method === 'pet' && call.input.species === 'owl'))
assert.match(pills[0].show({}).label, /^🦉 Mochi · Lv\.7/)

await pets.run('pet dragon')
assert.equal(toasts.at(-1).description, 'Pick cat, fox or owl')

await pets.run('name Biscuit')
assert.ok(rpcCalls.some(call => call.method === 'name' && call.input.name === 'Biscuit'))
assert.match(pills[0].show({}).label, /^🦉 Biscuit · Lv\.7/)

await pets.run('name')
assert.equal(toasts.at(-1).description, 'Name your pet: /pets name <name>')

await pets.run('bogus')
assert.match(toasts.at(-1).description, /^Try \/pets/)

// Starter naming uses the host dialog.
{
  state.pet.canChangeSpecies = true
  state.drop = null
  focusChanged.Fire(true)
  await flush()
  dialogAnswer = 'Pip'
  const panel = panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  assert.match(allText(panel), /Make a new friend/)
  const rename = findButton(panel, 'Rename')
  assert.ok(rename)
  rename.props.onPress()
  await flush(8)
  assert.equal(dialogPrompts.at(-1).title, 'Name your pet')
  assert.ok(rpcCalls.some(call => call.method === 'name' && call.input.name === 'Pip'))
  assert.match(pills[0].show({}).label, /^🦉 Pip · Lv\.7/)
  state.pet.canChangeSpecies = false
}

// Evolve is guarded until the pet is ready, then gives permanent power.
{
  state.pet.canEvolve = false
  focusChanged.Fire(true)
  await flush()
  await pets.run('evolve')
  assert.equal(toasts.at(-1).description, 'You can Evolve at Elder Lv.15')

  state.pet.canEvolve = true
  focusChanged.Fire(true)
  await flush()
  assert.match(pills[0].show({}).label, /★ Evolve/)
  assert.equal(pills[0].show({}).tone, 'warning')
  await pets.run('evolve')
  assert.ok(rpcCalls.some(call => call.method === 'evolve'))
  assert.equal(toasts.at(-1).description, '★ Evolved · back to Lv.1 Baby · Star 2 · +20% damage')
}

// Duel codes and share links.
{
  await pets.run('duel')
  assert.ok(rpcCalls.some(call => call.method === 'duel' && call.input.code === ''))
  assert.equal(copied.at(-1), 'DUELCODE')
  assert.equal(toasts.at(-1).description, 'Duel code copied')

  await pets.run('duel ABCdef')
  assert.ok(rpcCalls.some(call => call.method === 'duel' && call.input.code === 'ABCdef'))
  assert.equal(copied.at(-1), 'https://example.test/duel.html?d=x')
  assert.equal(toasts.at(-1).description, 'Duel link copied · Mochi wins!')
}

// Card copy modes.
{
  await card.run('')
  assert.equal(copied.at(-1), 'CARD')
  assert.equal(toasts.at(-1).description, 'Card copied')
  await card.run('--footer')
  assert.equal(copied.at(-1), 'FOOT')
  assert.equal(toasts.at(-1).description, 'Footer copied')
  await card.run('--link')
  assert.equal(copied.at(-1), 'LINK')
  assert.equal(toasts.at(-1).description, 'Link copied')
}

// A new fight plays a short intro, spins with reactions, pauses for the last reel,
// pops the jackpot, shows live spin history and settles into the clean result.
{
  const renderPanel = () => panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  const renderBand = () => slots[0].render(view, { active: true })
  const reelBox = (node, index) => walk(node).find(entry => entry.type === 'box' && entry.props.key === `reel-${index}`)
  const resolveWait = async () => {
    const wait = waits.shift()
    assert.ok(wait, 'expected a pending animation wait')
    wait.resolve(wait.seconds)
    await flush()
  }
  const advanceUntil = async (predicate, label) => {
    for (let tries = 0; tries < 180; tries += 1) {
      const node = renderPanel()
      if (predicate(node)) return node
      assert.ok(waits.length > 0, `expected a pending wait while waiting for ${label}`)
      await resolveWait()
    }
    throw new Error(`timed out waiting for ${label}`)
  }

  renderPanel()
  state.lastStrike = makeStrike()
  state.strikeSerial = 1
  state.pet.level = 8
  state.drop = null
  reducedMotion = false
  focusChanged.Fire(true)
  await flush()

  const intro = renderPanel()
  assert.match(allText(intro), /FIGHT!/)
  assert.match(allText(intro), /You vs The Stone Hand/)
  assert.match(allText(intro), /Spin 1 of 2/)
  assert.ok(findKey(intro, 'intro-arena'))
  assert.ok(findButton(intro, 'Skip'))
  assert.match(pills[0].show({}).label, /FIGHT!/)
  assert.equal(waits.length, 1)
  assert.equal(waits[0].seconds, 0.42)
  await resolveWait()

  const rolling = renderPanel()
  assert.match(allText(rolling), /Spinning…/)
  assert.match(allText(rolling), /Spin 1 of 2/)
  assert.ok(!walk(rolling).some(entry => entry.type === 'loader'))
  assert.equal(reelBox(rolling, 0).props.border, 'accent')
  assert.equal(findKey(rolling, 'spin-pip-1').props.loop, 'blink:0.9:0.55')
  assert.ok(findButton(rolling, 'Skip'))
  assert.equal(waits.length, 1)
  assert.ok(Math.abs(waits[0].seconds - 0.05) < 1e-9)

  const firstSettled = await advanceUntil(node => reelBox(node, 0).props.border === 'status-warning', 'first reel settle')
  assert.equal(reelBox(firstSettled, 1).props.border, 'accent')
  const secondSettled = await advanceUntil(node => reelBox(node, 1).props.border === 'status-warning', 'second reel settle')
  assert.equal(reelBox(secondSettled, 2).props.border, 'accent')
  assert.ok(Math.abs(waits[0].seconds - 0.21) < 1e-9, 'two hit reels should hold a near-miss pause before the last reel')

  const hit = await advanceUntil(node => /HIT 18/.test(allText(node)), 'first hit')
  assert.equal(reelBox(hit, 2).props.border, 'border-weak')
  assert.ok(findKey(hit, 'stage-pet').props.offset.y < 0, 'pet should hop on a hit')
  assert.ok(findKey(hit, 'boss-reaction').props.rotate < 0, 'boss should flinch on a hit')
  assert.ok(findKey(hit, 'hp-pulse').props.scale > 1, 'boss HP should pulse on a hit')
  assert.equal(findKey(hit, 'history-1-live').props.fill, 'surface-3')
  assert.equal(findKey(hit, 'history-2-live'), undefined)
  assert.equal(findBadge(hit, 'FURY ×3'), undefined, 'trigger chip waits for its pop beat')
  assert.ok(Math.abs(waits[0].seconds - 0.07) < 1e-9)
  await resolveWait()

  const triggerPop = await advanceUntil(node => Boolean(findBadge(node, 'FURY ×3')), 'trigger chip')
  assert.equal(findKey(triggerPop, 'trigger-pop-0').props.enter, 'fade scale')
  assert.ok(Math.abs(waits[0].seconds - 0.46) < 1e-9)

  const secondSpin = await advanceUntil(node => /Spin 2 of 2/.test(allText(node)), 'second spin')
  assert.match(allText(secondSpin), /FINAL SPIN/)
  const suspense = await advanceUntil(node => /Final reel…/.test(allText(node)), 'final suspense')
  assert.match(allText(suspense), /Final reel…/)
  assert.ok(Math.abs(waits[0].seconds - 0.51) < 1e-9, 'final spin should pause longer before its last reel')

  const impact = await advanceUntil(node => /HIT 24/.test(allText(node)), 'jackpot impact')
  assert.match(allText(impact), /JACKPOT! 4x POWER/)
  assert.equal(findKey(impact, 'stage-frame').props.fill, 'status-warning-bg')
  assert.equal(findKey(impact, 'stage-frame').props.border, 'status-warning')
  assert.equal(findKey(impact, 'jackpot-burst'), undefined, 'burst starts after the gold frame flash')
  assert.equal(findKey(impact, 'result-pop').props.scale, 1.12)
  assert.ok(Math.abs(waits[0].seconds - 0.1) < 1e-9)
  await resolveWait()

  const jackpot = renderPanel()
  assert.equal(findKey(jackpot, 'jackpot-burst').children.length, 5)
  const fourXScale = findKey(jackpot, 'result-pop').props.scale
  assert.equal(fourXScale, 1.22)
  assert.equal(findKey(jackpot, 'stage-frame').props.outline, 'status-warning')
  assert.ok(Math.abs(waits[0].seconds - 0.045) < 1e-9)
  await resolveWait()

  const shake = renderPanel()
  assert.deepEqual(findKey(shake, 'stage-frame').props.offset, { x: 4, y: 0 })
  const jackpotTrigger = await advanceUntil(node => Boolean(findBadge(node, 'JINGLE ×4')), 'jackpot trigger')
  assert.match(allText(jackpotTrigger), /JACKPOT! 4x POWER/)
  assert.ok(Math.abs(waits[0].seconds - 0.92) < 1e-9)

  const done = await advanceUntil(node => /Last: 2 spins/.test(allText(node)), 'final result')
  const text = allText(done)
  assert.match(text, /Last: 2 spins · 42 dmg/)
  assert.match(text, /BOSS DOWN · The Stone Hand/)
  assert.match(text, /\+16 XP/)
  assert.match(text, /LEVEL UP · Lv\.8/)
  assert.match(text, /JACKPOT! 4x POWER/)
  assert.equal(findButton(done, 'Skip'), undefined)
  assert.equal(findKey(done, 'stage-frame').props.fill, 'status-warning-bg')
  assert.equal(findKey(done, 'jackpot-burst').children.length, 5)
  assert.ok(findKey(done, 'stage-pet').props.offset.y === 0)
  assert.equal(findKey(done, 'history-1').props.opacity, 1)
  assert.equal(findKey(done, 'history-2').props.opacity, 1)
  assert.equal(findKey(done, 'history-1-live'), undefined)
  assert.equal(findKey(done, 'level-up-pop').props.enter, 'fade scale')
  assert.equal(findKey(done, 'result-banner').props.enter, 'fade scale')
  assert.doesNotMatch(pills[0].show({}).label, /FIGHT!/)
  const pulsedBand = renderBand()
  assert.equal(findKey(pulsedBand, 'band-frame').props.border, 'status-warning')
  assert.equal(findKey(pulsedBand, 'band-result-line').props.scale, 1.015)

  const replay = findButton(done, '↻ Replay')
  assert.ok(replay)
  replay.props.onPress()
  await flush()
  const replayed = renderPanel()
  assert.match(allText(replayed), /You vs The Stone Hand/)
  const skip = findButton(replayed, 'Skip')
  assert.ok(skip)
  skip.props.onPress()
  await flush()
  const skipped = renderPanel()
  assert.match(allText(skipped), /Last: 2 spins · 42 dmg/)
  assert.match(allText(skipped), /JACKPOT! 4x POWER/)

  while (waits.length > 0) {
    const wait = waits.shift()
    wait.resolve(wait.seconds)
    await flush()
  }
}

// A 5x jackpot is bigger than 4x, low HP shows FINISH IT on the stage,
// and mythic loot waits for the boss-down banner before its shimmer reveal.
{
  const renderPanel = () => panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  const resolveWait = async () => {
    const wait = waits.shift()
    assert.ok(wait, 'expected a pending animation wait')
    wait.resolve(wait.seconds)
    await flush()
  }
  const resolveWaitBySeconds = async seconds => {
    const index = waits.findIndex(wait => Math.abs(wait.seconds - seconds) < 1e-6)
    assert.ok(index >= 0, `expected a ${seconds}s wait, got [${waits.map(wait => wait.seconds).join(', ')}]`)
    const [wait] = waits.splice(index, 1)
    wait.resolve(wait.seconds)
    await flush()
  }
  const advanceUntil = async (predicate, label) => {
    for (let tries = 0; tries < 200; tries += 1) {
      const node = renderPanel()
      if (predicate(node)) return node
      assert.ok(waits.length > 0, `expected a pending wait while waiting for ${label}`)
      await resolveWait()
    }
    throw new Error(`timed out waiting for ${label}`)
  }

  const quick = makeStrike()
  quick.spinLimit = 2
  quick.rolls = 2
  quick.damage = 162
  quick.bossStartHp = 90
  quick.bossMaxHp = 90
  quick.rounds = [
    { damage: 72, reels: [true, false, false], note: null, hp: 18 },
    { damage: 90, reels: [true, true, true], note: 'triple x4 · triple +1x', hp: 0 },
  ]
  state.lastStrike = quick
  state.strikeSerial = 2
  state.drop = Object.assign(clone(initialState().drop), { rarity: 'mythic', name: 'Bright Feather' })
  state.pet.canEvolve = false
  state.pet.level = 8
  reducedMotion = false
  renderPanel()
  focusChanged.Fire(true)
  await flush()

  const intro = renderPanel()
  assert.match(allText(intro), /You vs The Stone Hand/)
  assert.doesNotMatch(allText(intro), /Bright Feather/)
  await resolveWait()

  const spinOne = renderPanel()
  assert.match(allText(spinOne), /Spin 1 of 2/)
  assert.ok(findKey(spinOne, 'finish-it'))
  assert.match(allText(spinOne), /FINISH IT/)
  assert.doesNotMatch(allText(spinOne), /Bright Feather/)

  const fiveX = await advanceUntil(
    node => /JACKPOT! 5x POWER/.test(allText(node)) && Boolean(findKey(node, 'jackpot-burst')),
    '5x jackpot',
  )
  assert.equal(findKey(fiveX, 'result-pop').props.scale, 1.36)
  assert.equal(findKey(fiveX, 'jackpot-burst').children.length, 7)
  assert.equal(findBadge(fiveX, 'JACKPOT! 5x POWER').props.variant, 'warning')

  const handoff = await advanceUntil(node => /Last: 2 spins/.test(allText(node)), 'boss-down handoff')
  assert.match(allText(handoff), /BOSS DOWN · The Stone Hand/)
  assert.doesNotMatch(allText(handoff), /Bright Feather/)
  assert.equal(findKey(handoff, 'drop-choice'), undefined)
  assert.equal(findButton(handoff, 'Skip'), undefined)

  const loot = await advanceUntil(node => Boolean(findKey(node, 'drop-choice')), 'mythic loot reveal')
  assert.match(allText(loot), /NEW MYTHIC CHARM/)
  assert.match(allText(loot), /Bright Feather/)
  const lootCard = findKey(loot, 'drop-choice')
  assert.match(lootCard.props.enter, /slide-up/)
  assert.equal(lootCard.props.loop, 'blink:0.75:0.65')
  assert.equal(lootCard.props.outline, 'status-warning')
  const pulsingPill = pills[0].show({})
  assert.match(pulsingPill.label, /charm ready!$/)
  assert.equal(pulsingPill.tone, 'accent')

  await resolveWaitBySeconds(1.05)
  const calmLoot = findKey(renderPanel(), 'drop-choice')
  assert.equal(calmLoot.props.loop, undefined)
  assert.equal(calmLoot.props.outline, undefined)

  while (waits.length > 0) await resolveWait()
}

// Evolving sends a star up from the pet sprite and pulses the header frame.
{
  const renderPanel = () => panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  const resolveWait = async () => {
    const wait = waits.shift()
    assert.ok(wait, 'expected a pending animation wait')
    wait.resolve(wait.seconds)
    await flush()
  }
  state.drop = null
  state.pet.canEvolve = true
  reducedMotion = false
  focusChanged.Fire(true)
  await flush()
  await pets.run('evolve')

  const start = renderPanel()
  assert.ok(findKey(start, 'evolve-star'))
  assert.equal(findKey(start, 'pet-header-avatar').props.border, 'status-warning')
  await resolveWait()
  const risen = renderPanel()
  assert.equal(findKey(risen, 'evolve-star').props.offset.y, -3)
  while (waits.length > 0) await resolveWait()
  assert.equal(findKey(renderPanel(), 'evolve-star'), undefined)
}

// A free spin keeps the count and shows a blue cue and pip.
{
  const freeStrike = makeStrike()
  freeStrike.spinLimit = 1
  freeStrike.rolls = 1
  freeStrike.damage = 0
  freeStrike.xp = 2
  freeStrike.leveled = false
  freeStrike.killed = false
  freeStrike.escaped = true
  freeStrike.medals = []
  freeStrike.rounds = [{ damage: 0, reels: [false, false, false], note: "miss didn't count", hp: 150 }]
  freeStrike.moment = { kind: 'escape', boss: 'The Stone Hand', hpLeft: 150, rematch: 2 }
  state.drop = null
  state.lastStrike = freeStrike
  state.strikeSerial = 4
  reducedMotion = true
  focusChanged.Fire(true)
  await flush()
  const panel = panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  assert.equal(findBadge(panel, 'FREE SPIN').props.variant, 'accent')
  assert.equal(findKey(panel, 'spin-pip-1').props.fill, 'status-info')
  assert.ok(findBadge(panel, "GUARD didn't count"))
  assert.equal(findKey(panel, 'spin-pip-1').props.loop, undefined)
}

// Reduced motion shows the final result, loot and history with no pending waits.
{
  state.drop = clone(initialState().drop)
  state.lastStrike = makeStrike()
  state.strikeSerial = 5
  reducedMotion = true
  focusChanged.Fire(true)
  await flush()
  assert.equal(waits.length, 0)
  const panel = panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  assert.match(allText(panel), /Last: 2 spins/)
  assert.ok(findKey(panel, 'drop-choice'))
  assert.equal(findButton(panel, 'Skip'), undefined)
}

// Playtest mode shows the Playtest card with turn, scenario and reset controls.
{
  const renderPanel = () => panels[0].render(view, { sessionId: 'ses_test', placement: 'side', width: 360, height: 800 })
  state.playtest = true
  focusChanged.Fire(true)
  await flush(12)

  const panel = renderPanel()
  const text = allText(panel)
  assert.match(text, /PLAYTEST/)
  assert.match(text, /Turn presets use the real work-turn path/)
  assert.match(text, /Scenarios reset the playtest save/)
  assert.ok(findKey(panel, 'playtest-lab'))
  assert.ok(playtestCalls.some(call => call.method === 'info'))
  assert.ok(findButton(panel, 'Small turn'))
  assert.ok(findButton(panel, '4x jackpot'))
  assert.ok(findButton(panel, 'Evolve star'))
  assert.ok(findButton(panel, 'Mid game'))
  assert.ok(findButton(panel, 'Reset'))

  const jackpot = findButton(panel, '4x jackpot')
  jackpot.props.onPress()
  await flush(12)
  assert.ok(playtestCalls.some(call => call.method === 'scenario' && call.input.id === 'jackpot-4x'))

  const turn = findButton(renderPanel(), 'Mixed turn')
  assert.ok(turn)
  turn.props.onPress()
  await flush(12)
  assert.ok(playtestCalls.some(call => call.method === 'turn' && call.input.preset === 'mixed'))

  const profile = findButton(renderPanel(), 'Mid game')
  assert.ok(profile)
  profile.props.onPress()
  await flush(12)
  assert.ok(playtestCalls.some(call => call.method === 'reset' && call.input.profile === 'mid'))

  const reset = findButton(renderPanel(), 'Reset')
  assert.ok(reset)
  reset.props.onPress()
  await flush(12)
  assert.ok(playtestCalls.some(call => call.method === 'reset' && call.input.profile === undefined))

  state.playtest = false
  focusChanged.Fire(true)
  await flush(4)
  assert.equal(findKey(renderPanel(), 'playtest-lab'), undefined)
  assert.doesNotMatch(allText(renderPanel()), /PLAYTEST/)
}

// Disposing cancels the poll timer and stops further work.
disposing.Fire('reload')
assert.equal(delayTasks.size, 0)
const pendingBefore = rpcCalls.length
focusChanged.Fire(true)
await flush()
assert.equal(rpcCalls.length, pendingBefore)
assert.deepEqual(spawnErrors, [])
