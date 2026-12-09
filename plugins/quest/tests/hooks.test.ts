import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { defaultSave } from '../hooks/quest/save'

type Held = { value: unknown; version: number }

/** What the test watches besides the drawing: the store, the log lines, the commands. */
type World = { saved: Map<string, Held>; logs: string[]; commands: string[] }

const newWorld = (save?: unknown): World => ({
  saved: new Map(save === undefined ? [] : [['save', { value: save, version: 1 }]]),
  logs: [],
  commands: [],
})

/** A store that answers the versioned reads and conditional writes this mod makes. */
function storeOf(on: On, saved: Map<string, Held>): void {
  on('store.get', ($, e) => ({ value: { value: saved.get(e.key)?.value, version: saved.get(e.key)?.version ?? 0 } }))
  on('store.set', ($, e) => {
    const version = (saved.get(e.key)?.version ?? 0) + 1

    saved.set(e.key, { value: e.value, version })

    return { value: { isSet: true, version } }
  })
}

type Registered = { command: string; dispose: () => Promise<void> }

/** Every stub this mod needs, before its first call on `$`. */
function stubsOf(on: On, world: World): void {
  storeOf(on, world.saved)
  on('session.start', () => ({ cwd: '/work' }))
  on('command.register', ($, e) => {
    world.commands.push(e.name)

    return { value: { command: e.name, dispose: undefined } as unknown as Registered }
  })
  on('tool.call', () => ({ result: 'ok' }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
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
  plugin: 'quest',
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
  plugin: 'quest',
  component: 'Pane',
  requestId: 'quest',
  viewport: { columns: 120, rows: 40 },
  props: {
    title: 'Claude Quest',
    isFocused: true,
    bodyColumns: 60,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
} as const

const turnEnd = (turnId: string) =>
  ({ answer: 'done', durationMs: 1, isAborted: false, turnId, reason: 'answer' }) as const

const heroOf = (world: World): { xp: number; level: number; gold: number; hp: number } =>
  (world.saved.get('save')?.value as { hero: { xp: number; level: number; gold: number; hp: number } }).hero

test('a clean edit raises XP, and the band draws the hero and a foe', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'one', new_string: 'two' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Lv\.1/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /⚔ [A-Z]/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /drawn by Claude Code/ })).toBeDefined()
  await ui.unmount()
})

test('reading a file pays nothing, so the band keeps a hero at zero XP', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Read', file_path: 'src/a.ts' })
  await $.tool.call({ tool: 'Grep', pattern: 'needle' })
  await $.tool.call({ tool: 'LS', path: 'src' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: / 0\/60/ })).toBeDefined()
  await ui.unmount()
})

test('a green test run pays more than a clean edit', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  await $.tool.call({ tool: 'Edit', file_path: 'a.ts', old_string: 'a', new_string: 'b' })
  await $.turn.complete(turnEnd('t1'))

  const afterEdit = heroOf(world)

  await $.tool.call({ tool: 'Bash', command: 'npm test' })
  await $.turn.complete(turnEnd('t2'))

  const afterTest = heroOf(world)

  expect(afterTest.level * 1000 + afterTest.xp).toBeGreaterThan(afterEdit.level * 1000 + afterEdit.xp)
})

test('session start registers four commands', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(world.commands.sort()).toEqual(['card', 'equip', 'inv', 'quest'])
})

test('the pane draws the hero, the inventory and the log', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Wanderer/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Main hand/ })).toBeDefined()

  await ui.press({ key: 'inventory' })
  expect(await ui.find({ type: 'Text', text: /Nothing yet/ })).toBeDefined()

  await ui.press({ key: 'log' })
  expect(await ui.find({ type: 'Text', text: /No deeds yet/ })).toBeDefined()

  await ui.unmount()
})

test('the inventory lists a stored item, and a press equips it', async ($, on) => {
  const save = defaultSave(1_700_000_000_000, 'Ada')
  const world = newWorld(save)

  save.inventory.push({ itemId: 'grep-blade', at: 1_700_000_000_000, isNew: true })

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'inv', args: '', ...RUN })

  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Grep Blade/ })).toBeDefined()

  await ui.press({ key: 'grep-blade-on' })
  expect(await ui.find({ key: 'grep-blade-off' })).toBeDefined()

  await ui.press({ key: 'grep-blade-off' })
  expect(await ui.find({ key: 'grep-blade-on' })).toBeDefined()

  await ui.unmount()
})

test('only /card prints text; the rest show the model nothing', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect((await $.command.run({ command: 'quest', args: '', ...RUN })).text).toBeUndefined()
  expect((await $.command.run({ command: 'inv', args: '', ...RUN })).text).toBeUndefined()
  expect((await $.command.run({ command: 'equip', args: 'hand none', ...RUN })).text).toBeUndefined()

  const card = await $.command.run({ command: 'card', args: '', ...RUN })

  expect(card.text).toContain('CLAUDE QUEST')

  const footer = await $.command.run({ command: 'card', args: '--footer', ...RUN })

  expect(footer.text).not.toContain('\n')
  expect(footer.text).toContain('Lv.1')
})

test('a finished turn writes the save to the store', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(world.saved.has('save')).toBe(false)

  await $.tool.call({ tool: 'Bash', command: 'git commit -m "work"' })
  await $.turn.complete(turnEnd('t'))

  const written = world.saved.get('save')?.value as { hero: { xp: number }; stats: { commits: number } } | undefined

  expect(written).toBeDefined()
  expect(written?.stats.commits).toBe(1)
  expect(written?.hero.xp).toBeGreaterThan(0)
})

test('an empty turn still pays a few XP', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.turn.complete(turnEnd('t'))

  expect(heroOf(world).xp).toBe(5)
})

test('a survey in the band is left to the survey', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal', props: { ...BAND.props, hasSurvey: true } })

  expect(await ui.find({ type: 'Text', text: /Lv\.1/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /drawn by Claude Code/ })).toBeDefined()
  await ui.unmount()
})

test('/equip takes a slot word and an item, and says so in the log', async ($, on) => {
  const save = defaultSave(1_700_000_000_000, 'Ada')
  const world = newWorld(save)

  save.inventory.push({ itemId: 'ci-cuirass', at: 1_700_000_000_000, isNew: true })

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'equip', args: 'shield ci', ...RUN })

  expect(world.logs.join('\n')).toContain('CI Cuirass')

  await $.turn.complete(turnEnd('t'))

  const written = world.saved.get('save')?.value as { equipped: { armor: string | null } } | undefined

  expect(written?.equipped.armor).toBe('ci-cuirass')
})
