import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { AFFINITY_COLORS, SPECIES, speciesOf } from '../hooks/pets/catalog'
import { HATCH_COST } from '../hooks/pets/constants'
import { starterFor } from '../hooks/pets/engine'
import { defaultSave } from '../hooks/pets/save'
import type { Save } from '../hooks/pets/types'

type Held = { value: unknown; version: number }

/** What the test watches besides the drawing: the store, the log lines, the commands, the panes. */
type World = { saved: Map<string, Held>; logs: string[]; commands: string[]; opens: string[] }

const newWorld = (save?: unknown): World => ({
  saved: new Map(save === undefined ? [] : [['save', { value: save, version: 1 }]]),
  logs: [],
  commands: [],
  opens: [],
})

/** A store that answers the versioned reads and conditional writes this mod makes. */
function storeOf(on: On, saved: Map<string, Held>): void {
  on('store.get', ($, e) => {
    const held = saved.get(e.key)

    return { value: held?.value, version: held?.version ?? 0 }
  })
  on('store.set', ($, e) => {
    const current = saved.get(e.key)?.version ?? 0

    if (typeof e.ifVersion === 'number' && e.ifVersion !== current) {
      return { value: { isSet: false, version: current } }
    }

    const version = current + 1

    saved.set(e.key, { value: e.value, version })

    return { value: { isSet: true, version } }
  })
}

type Registered = { command: string; dispose: () => Promise<void> }

/** Every stub this mod needs, before its first call on `$`. */
function stubsOf(on: On, world: World): void {
  storeOf(on, world.saved)
  on('session.start', () => ({ cwd: '/work' }))
  on('classic.SessionStart', () => ({}))
  on('command.register', ($, e) => {
    world.commands.push(e.name)

    return { value: { command: e.name, dispose: undefined } as unknown as Registered }
  })
  on('tool.call', () => ({ result: 'ok' }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.open', ($, e) => {
    world.opens.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.log', ($, e) => {
    world.logs.push(e.text)

    return { value: undefined }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['drawn by Claude Code'] }))
}

const RUN = {
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 120 },
} as const

const BAND = {
  plugin: 'vibe-pets',
  component: 'AbovePrompt',
  requestId: 'band',
  viewport: { columns: 120, rows: 40 },
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 110,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

const PANE = {
  plugin: 'vibe-pets',
  component: 'Pane',
  requestId: 'vibe-pets',
  viewport: { columns: 120, rows: 40 },
  props: {
    title: 'Vibe Pets',
    isFocused: true,
    bodyColumns: 60,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
} as const

const turnEnd = (turnId: string) =>
  ({ answer: 'done', durationMs: 1, isAborted: false, turnId, reason: 'answer' }) as const

const saveOf = (world: World): Save => world.saved.get('save')?.value as Save

test('a clean edit fills one point and the band draws the egg', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'one', new_string: 'two' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /1\/10/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\+1 edit/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /found/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /drawn by Claude Code/ })).toBeDefined()

  const species = starterFor('/work')

  expect(await ui.find({ type: 'Text', text: species.glyph })).toBeDefined()

  const nameNode = (await ui.findAll({ type: 'Text', text: species.name })).find(node => node.props.color !== undefined)
  const starNode = (await ui.findAll({ type: 'Text', text: '★☆☆' })).find(node => node.props.color === 'warning')

  expect(nameNode?.props.color).toBe(AFFINITY_COLORS[species.affinity])
  expect(starNode).toBeDefined()

  await ui.unmount()
})

test('reading a file pays nothing, so the egg stays at zero', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Read', file_path: 'src/a.ts' })
  await $.tool.call({ tool: 'Grep', pattern: 'needle' })
  await $.tool.call({ tool: 'Glob', pattern: 'src/**' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /0\/10/ })).toBeDefined()
  await ui.unmount()
})

test('a shell command that earns nothing leaves the egg and the save alone', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.turn.complete(turnEnd('t0'))

  await $.tool.call({ tool: 'Bash', command: 'node build.js' })
  await $.turn.complete(turnEnd('t1'))

  const save = saveOf(world)

  expect(save.progress).toBe(0)
  expect(save.stats.actions).toBe(0)
  expect(save.stats.commits).toBe(0)
})

test('a green test run fills more of the egg than a clean edit', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete(turnEnd('t1'))

  const afterEdit = saveOf(world).progress

  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  await $.turn.complete(turnEnd('t2'))

  expect(saveOf(world).progress).toBeGreaterThan(afterEdit)
})

test('session start registers two commands', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(world.commands.sort()).toEqual(['card', 'pets'])
})

test('two commits hatch a pet and the save keeps it', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "one"' })
  await $.turn.complete(turnEnd('t1'))
  await $.tool.call({ tool: 'Bash', command: 'git commit -m "two"' })
  await $.turn.complete(turnEnd('t2'))

  const save = saveOf(world)

  expect(save.hatches).toBe(1)
  expect(save.stats.hatches).toBe(1)
  expect(save.progress).toBe(0)
  expect(save.roster.length).toBeGreaterThanOrEqual(1)
})

test('a hatch holds on the band until the next action', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "one"' })
  await $.tool.call({ tool: 'Bash', command: 'git commit -m "two"' })

  const revealed = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await revealed.find({ type: 'Text', text: /hatched!|grew up|became radiant|already radiant/ })).toBeDefined()
  expect(await revealed.find({ type: 'Text', text: /✦ ✧/ })).toBeDefined()
  await revealed.unmount()

  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'a', new_string: 'b' })

  const after = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await after.find({ type: 'Text', text: /hatched!|grew up|became radiant|already radiant/ })).toBeUndefined()
  expect(await after.find({ type: 'Text', text: /✦ ✧/ })).toBeUndefined()
  await after.unmount()
})

test('a stray read does not wipe the hatch reveal', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "one"' })
  await $.tool.call({ tool: 'Bash', command: 'git commit -m "two"' })
  await $.tool.call({ tool: 'Bash', command: 'ls -la' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /hatched!|grew up|became radiant|already radiant/ })).toBeDefined()
  await ui.unmount()
})

test('the log records work deeds, not only hatches', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Bash', command: 'git commit -m "ship"' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.press({ key: 'log' })
  expect(await ui.find({ type: 'Text', text: /Committed \(\+5\)/ })).toBeDefined()
  await ui.unmount()
})

test('the pane draws the familiar, the field guide and the log', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ key: 'familiar' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Found 1 of/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /points hatches a pet/ })).toBeDefined()

  await ui.press({ key: 'guide' })
  expect(await ui.find({ type: 'Text', text: /Types/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\?\?\?/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Fire|Water|Earth|Air/ })).toBeDefined()

  await ui.press({ key: 'log' })
  expect(await ui.find({ type: 'Text', text: /joined you from this project/ })).toBeDefined()

  await ui.unmount()
})

test('the guide can make another found creature active', async ($, on) => {
  const save = defaultSave(1_700_000_000_000)

  save.roster.push(
    { speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: 1, lastFoundAt: 1 },
    { speciesId: 'mossbit', stars: 1, genomeSeed: 'b', firstFoundAt: 1, lastFoundAt: 1 },
  )
  save.activeSpeciesId = 'nib'

  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  await ui.press({ key: 'guide' })
  await ui.press({ key: 'mossbit-focus' })
  expect(await ui.find({ key: 'mossbit-focus' })).toBeUndefined()

  await ui.unmount()
  await $.turn.complete(turnEnd('t'))

  expect(saveOf(world).activeSpeciesId).toBe('mossbit')
})

test('a rank-up shows the keepsake eggs and picking one sticks', async ($, on) => {
  const save = defaultSave(1_700_000_000_000)

  save.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: 1, lastFoundAt: 1 })
  save.activeSpeciesId = 'nib'
  save.hatches = 9
  save.stats.hatches = 9
  save.progress = HATCH_COST - 1

  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Bash', command: 'git commit -m "rank"' })
  await $.turn.complete(turnEnd('t1'))

  const keepsake = saveOf(world).keepsake
  const picked = keepsake?.speciesIds[0]

  expect(keepsake).toBeDefined()
  expect(picked).toBeDefined()

  if (picked === undefined) return

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Keepsake egg/ })).toBeDefined()

  await ui.press({ key: `${picked}-keepsake` })
  await ui.unmount()
  await $.turn.complete(turnEnd('t2'))

  expect(saveOf(world).keepsake?.chosen).toBe(picked)
})

test('the widget shows the egg at a glance', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal', props: { ...PANE.props, placement: 'widget' } })

  expect(await ui.find({ type: 'Text', text: /0\/10/ })).toBeDefined()
  await ui.unmount()
})

test('the band cracks the egg as the last point lands', async ($, on) => {
  const save = defaultSave(1_700_000_000_000)

  save.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: 1, lastFoundAt: 1 })
  save.activeSpeciesId = 'nib'
  save.progress = 9

  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /╲/ })).toBeDefined()
  await ui.unmount()
})

test('only /card prints text; /pets shows the model nothing', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.turn.complete(turnEnd('t0'))

  expect((await $.command.run({ command: 'pets', args: '', ...RUN })).text).toBeUndefined()
  expect(world.opens).toContain('vibe-pets')

  const card = await $.command.run({ command: 'card', args: '', ...RUN })

  expect(card.text).toContain('VIBE PETS')
  expect(card.text).toContain('PROJECT')
  expect(card.text).toContain('work')

  const save = saveOf(world)
  const species = speciesOf(save.roster[0]?.speciesId ?? null)

  expect(species).not.toBeNull()

  const footer = await $.command.run({ command: 'card', args: '--footer now', ...RUN })

  expect(footer.text).not.toContain('\n')
  expect(footer.text).toContain(species?.name ?? '')
  expect(footer.text).toContain('work')
  expect(footer.text).toContain(`/${SPECIES.length} found`)
})

test('the name command names the active pet and clears it', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.command.run({ command: 'pets', args: 'name Mochi', ...RUN })
  await $.turn.complete(turnEnd('t1'))

  expect(saveOf(world).roster[0]?.nickname).toBe('Mochi')

  const card = await $.command.run({ command: 'card', args: '', ...RUN })

  expect(card.text).toContain('Mochi')

  await $.command.run({ command: 'pets', args: 'name', ...RUN })
  await $.turn.complete(turnEnd('t2'))

  expect(saveOf(world).roster[0]?.nickname).toBeUndefined()
})

test('a share link carries a visit postcard', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const link = await $.command.run({ command: 'card', args: '--link', ...RUN })
  const code = (link.text ?? '').split('d=')[1]

  expect(link.text).toContain('card.html?d=')
  expect(code).toBeDefined()

  if (code === undefined || code === '') return

  await $.command.run({ command: 'pets', args: `visit ${code}`, ...RUN })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Visiting/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /not part of your guide/ })).toBeDefined()

  await ui.unmount()
  await $.turn.complete(turnEnd('t'))
})

test('panel off keeps the guide closed even when asked', { options: { panel: 'off' } }, async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const result = await $.command.run({ command: 'pets', args: 'guide', ...RUN })

  expect(result.text).toBeUndefined()
  expect(world.opens).toEqual([])

  await $.turn.complete(turnEnd('t'))
})

test('a finished turn writes the save to the store', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(world.saved.has('save')).toBe(false)

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "work"' })
  await $.turn.complete(turnEnd('t'))

  const written = saveOf(world)

  expect(written).toBeDefined()
  expect(written.stats.commits).toBe(1)
  expect(written.progress).toBe(5)
})

test('a conflicting write merges the other session instead of overwriting it', async ($, on) => {
  const start = defaultSave(1_700_000_000_000)

  start.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: 1, lastFoundAt: 1 })
  start.activeSpeciesId = 'nib'

  const world = newWorld(start)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "ours"' })

  // Another session landed a newer save before this turn flushed.
  const remote = defaultSave(1_700_000_000_000)

  remote.roster.push({ speciesId: 'mossbit', stars: 1, genomeSeed: 'b', firstFoundAt: 2, lastFoundAt: 2 })
  remote.activeSpeciesId = 'mossbit'
  remote.stats.commits = 3
  remote.stats.points = 5
  remote.progress = 5
  world.saved.set('save', { value: remote, version: 2 })

  await $.turn.complete(turnEnd('t'))

  const written = saveOf(world)

  expect(written.roster.map(entry => entry.speciesId).sort()).toEqual(['mossbit', 'nib'])
  expect(written.stats.commits).toBe(3)
  expect(written.stats.points).toBe(5)
  expect(written.progress).toBe(5)
  expect(world.saved.get('save')?.version).toBe(3)
})

test('a resume reloads the store instead of showing the old session', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const resumed = defaultSave(1_700_000_000_000)

  resumed.roster.push({ speciesId: 'mossbit', stars: 1, genomeSeed: 'b', firstFoundAt: 1, lastFoundAt: 1 })
  resumed.activeSpeciesId = 'mossbit'
  world.saved.set('save', { value: resumed, version: 2 })

  await $.classic.SessionStart({ source: 'resume', cwd: '/other' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Fern/ })).toBeDefined()
  await ui.unmount()
})

test('a survey in the band is left to the survey', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, hasSurvey: true } })

  expect(await ui.find({ type: 'Text', text: /\/10/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /drawn by Claude Code/ })).toBeDefined()
  await ui.unmount()
})
