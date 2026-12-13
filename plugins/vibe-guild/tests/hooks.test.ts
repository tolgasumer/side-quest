import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { defaultSave } from '../hooks/guild/save'
import { charmOf } from '../hooks/guild/loot'
import type { GuildSave } from '../hooks/guild/types'

type Held = { value: unknown; version: number }
type World = { saved: Map<string, Held>; logs: string[]; commands: string[]; opens: string[] }

const AT = 1_700_000_000_000

const newWorld = (save?: unknown): World => ({
  saved: new Map(save === undefined ? [] : [['save', { value: save, version: 1 }]]),
  logs: [],
  commands: [],
  opens: [],
})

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

function stubsOf(on: On, world: World): void {
  storeOf(on, world.saved)
  on('session.start', () => ({ cwd: '/work' }))
  on('classic.SessionStart', () => ({}))
  on('command.register', ($, e) => {
    world.commands.push(e.name)

    return { value: { command: e.name, dispose: undefined } }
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

const BAND = {
  plugin: 'vibe-guild',
  component: 'AbovePrompt',
  requestId: 'band',
  viewport: { columns: 120, rows: 40 },
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 12,
    bodyColumns: 110,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const PANE = {
  plugin: 'vibe-guild',
  component: 'Pane',
  requestId: 'vibe-guild',
  viewport: { columns: 120, rows: 40 },
  props: {
    title: 'Vibe Guild',
    isFocused: true,
    bodyColumns: 60,
    placement: 'inline',
    scroll: { offset: 0, bodyRows: 24 },
    view: {},
  },
} as const

const RUN = {
  origin: { kind: 'composer' },
  presentation: { isFullscreen: false, columns: 120 },
} as const

const turnEnd = (turnId: string) =>
  ({ answer: 'done', durationMs: 1, isAborted: false, turnId, reason: 'answer' }) as const

const saveOf = (world: World): GuildSave => world.saved.get('save')?.value as GuildSave

test('a meaningful edit fights one battle and draws the guild band', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'one', new_string: 'two' })
  await $.turn.complete(turnEnd('turn-1'))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /WIN|LOSS/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /🎰/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Warrior Lv\.0/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /\/6 XP/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /drawn by Claude Code/ })).toBeDefined()

  const save = saveOf(world)

  expect(save.hero.wins + save.hero.losses).toBe(1)
  expect(save.hero.xp).toBeGreaterThan(0)

  await ui.unmount()
})

test('a saved pending charm survives a restart and is drawn in the band', async ($, on) => {
  const save = defaultSave(AT)
  const pending = charmOf('pending-hook:charm')
  save.pendingCharm = pending
  save.pendingLean = 'Mage'
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Charm ready/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: new RegExp(pending.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeDefined()

  await ui.unmount()
})

test('the guild and card commands register, and the pane draws the hero', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(world.commands).toContain('guild')
  expect(world.commands).toContain('card')

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /Vibe Guild/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Warrior · Lv\.0/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Power 4/ })).toBeDefined()

  await pane.unmount()
})

test('a full bar can be spent on a class and is saved', async ($, on) => {
  const save = defaultSave(AT)
  save.hero.xp = save.hero.threshold
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'guild', args: 'choose Mage', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  const next = saveOf(world)

  expect(next.hero.className).toBe('Mage')
  expect(next.hero.level).toBe(1)
  expect(next.hero.power).toBe(6)
  expect(next.hero.xp).toBe(0)
})

test('the card command prints a static share link', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const out = await $.command.run({ command: 'card', args: '--link', ...RUN })

  expect(out.text).toMatch(/^https:\/\/tolgasumer\.github\.io\/vibe-guild\/card\.html\?d=/)
})

test('the pane opens on /guild', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'guild', args: '', ...RUN })

  expect(world.opens).toContain('vibe-guild')
})
