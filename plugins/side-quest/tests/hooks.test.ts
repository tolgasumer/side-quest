import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { strikeOf } from '../hooks/pets/battle'
import { bossOf } from '../hooks/pets/boss'
import { isTriple } from '../hooks/pets/reels'
import { defaultSave } from '../hooks/pets/save'
import { duelCodeOf } from '../hooks/pets/duel'
import { FUSE_POWER, charmOf } from '../hooks/pets/loot'
import type { PetSave } from '../hooks/pets/types'

type Held = { value: unknown; version: number }
type World = { saved: Map<string, Held>; logs: string[]; commands: string[]; opens: string[]; failReads: number }

const AT = 1_700_000_000_000

const newWorld = (save?: unknown): World => ({
  saved: new Map(save === undefined ? [] : [['save-v2', { value: save, version: 1 }]]),
  logs: [],
  commands: [],
  opens: [],
  failReads: 0,
})

function storeOf(on: On, world: World): void {
  on('store.get', ($, e) => {
    if (world.failReads > 0) {
      world.failReads -= 1
      throw new Error('storage unavailable')
    }

    const held = world.saved.get(e.key)

    return { value: held?.value, version: held?.version ?? 0 }
  })
  on('store.set', ($, e) => {
    const current = world.saved.get(e.key)?.version ?? 0

    if (typeof e.ifVersion === 'number' && e.ifVersion !== current) {
      return { value: { isSet: false, version: current } }
    }

    const version = current + 1
    world.saved.set(e.key, { value: e.value, version })

    return { value: { isSet: true, version } }
  })
}

function stubsOf(on: On, world: World): void {
  storeOf(on, world)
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
  plugin: 'side-quest',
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
  plugin: 'side-quest',
  component: 'Pane',
  requestId: 'side-quest',
  viewport: { columns: 120, rows: 40 },
  props: {
    title: 'Side Quest',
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

const saveOf = (world: World): PetSave => world.saved.get('save-v2')?.value as PetSave

test('a meaningful edit earns XP and strikes the boss', async ($, on) => {
  const world = newWorld()
  const pet = defaultSave(AT).pet
  let seed = 'turn-1'

  for (let index = 0; index < 200; index += 1) {
    const candidate = `turn-hit-${index}`

    if (strikeOf(pet, null, candidate).reels.some(Boolean)) {
      seed = candidate
      break
    }
  }

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'one', new_string: 'two' })
  await $.turn.complete(turnEnd(seed))

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /spins? · \d+ dmg/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /🎰/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Boss \d/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Fox · baby/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /drawn by Claude Code/ })).toBeDefined()

  const save = saveOf(world)

  expect(save.pet.xp).toBe(1)
  expect(save.boss.hp).toBe(save.boss.maxHp)
  expect(save.boss.hits).toBe(0)
  expect(save.pendingCharm !== null || save.boss.retry).toBe(true)

  await ui.unmount()
})

test('a new save shows the welcome card and warm-up hint', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /Welcome! Choose your companion/ })).toBeDefined()
  expect(await pane.find({ type: 'Button', text: /Cat/ })).toBeDefined()
  expect(await pane.find({ type: 'Button', text: /Fox/ })).toBeDefined()
  expect(await pane.find({ type: 'Button', text: /Owl/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Name it: \/pets name Mochi/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /warm-up win with a rare or better charm/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /It shuffles in for a snack/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Steady · escapes at 5 spins/ })).toBeDefined()

  await pane.unmount()

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: /Welcome! Pick Cat, Fox or Owl/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /first fight is a warm-up win/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /5 spins left/ })).toBeDefined()

  await band.unmount()
})

test('a saved pending charm survives a restart and is drawn in the band', async ($, on) => {
  const save = defaultSave(AT)
  const pending = charmOf('pending-hook:charm')
  save.pendingCharm = pending
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await ui.find({ type: 'Text', text: /Charm ready/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: new RegExp(pending.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })).toBeDefined()

  await ui.unmount()
})

test('the band calls out Evolve ready and the pane points to the champion', async ($, on) => {
  const save = defaultSave(AT)
  save.pet.level = 15
  save.pet.threshold = 80
  save.pet.power = 34
  save.boss = bossOf(19)
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: /★ Evolve ready/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /Evolve ready · resets to Lv\.1/ })).toBeDefined()

  await band.unmount()

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /Next boss is the Cycle 1 champion/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Back to Lv\.1 Baby/ })).toBeDefined()

  await pane.unmount()
})

test('a waiting charm shows its compare and fuse value in the pane', async ($, on) => {
  const save = defaultSave(AT)
  save.charm = charmOf('equipped-hook')
  save.pendingCharm = charmOf('pending-hook')
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /NEW .*CHARM/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Fuse for \+/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /FIRST CHARM|BETTER STATS|MIXED STATS|WEAKER STATS|SAME STATS/ })).toBeDefined()

  await pane.unmount()
})

test('the pets and card commands register, and the pane draws the pet', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  expect(world.commands).toContain('pets')
  expect(world.commands).toContain('card')

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /Side Quest/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Fox · baby · Lv\.1/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Power 4/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: /Boss 1/ })).toBeDefined()

  await pane.unmount()
})

test('pet choices survive a storage read failure before the first write', async ($, on) => {
  const world = newWorld()
  world.failReads = 1

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'pets', args: 'pet owl', ...RUN })
  await $.command.run({ command: 'pets', args: 'name Mochi', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  const saved = saveOf(world)

  expect(saved.pet.species).toBe('owl')
  expect(saved.pet.name).toBe('Mochi')
})

test('the pet command changes the look and is saved', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'pets', args: 'pet owl', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  const next = saveOf(world)

  expect(next.pet.species).toBe('owl')
  expect(next.pet.level).toBe(1)
  expect(next.pet.power).toBe(4)
})

test('the name command names the pet and is saved', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'pets', args: 'name   Mochi  ', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  expect(saveOf(world).pet.name).toBe('Mochi')
})

test('the fuse command turns a waiting charm into keepsake power and is saved', async ($, on) => {
  const save = defaultSave(AT)
  const pending = charmOf('fuse-hook:charm')
  save.pendingCharm = pending
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'pets', args: 'fuse', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  const next = saveOf(world)

  expect(next.pendingCharm).toBeNull()
  expect(next.pet.keepsakes).toBe(FUSE_POWER[pending.rarity])
  expect(next.charm).toBeNull()
})

test('the evolve command banks power and resets the level track', async ($, on) => {
  const save = defaultSave(AT)
  save.pet.level = 15
  save.pet.threshold = 80
  save.pet.power = 35
  save.pet.keepsakes = 2
  save.boss = bossOf(6)
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'pets', args: 'evolve', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  const next = saveOf(world)

  expect(next.pet.level).toBe(1)
  expect(next.pet.xp).toBe(0)
  expect(next.pet.power).toBe(4)
  expect(next.pet.evolutions).toBe(1)
  expect(next.pet.evolvedPower).toBe(35)
  expect(next.pet.keepsakes).toBe(2)
  expect(next.boss.depth).toBe(6)
})

test('work done while a charm waits is saved and played after equip', async ($, on) => {
  const now = Date.now()
  const save = defaultSave(now)
  const pending = charmOf('queued-hook:charm')
  save.pendingCharm = pending
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'one', new_string: 'two' })
  await $.turn.complete(turnEnd('queue-work'))

  const queued = saveOf(world)

  expect(queued.queuedTurns).toHaveLength(1)
  expect(queued.queuedTurns[0]?.actions).toHaveLength(1)
  expect(queued.pet.xp).toBe(0)

  await $.command.run({ command: 'pets', args: 'equip', ...RUN })
  await $.turn.complete(turnEnd('flush'))

  const settled = saveOf(world)

  expect(settled.queuedTurns).toEqual([])
  expect(settled.pet.xp).toBeGreaterThan(0)
  expect(settled.pendingCharm?.id).not.toBe(pending.id)
  expect(settled.boss.hp).toBe(settled.boss.maxHp)
  expect(settled.boss.hits).toBe(0)
})

test('a full held-turn queue says so in the pane', async ($, on) => {
  const save = defaultSave(AT)
  save.pendingCharm = charmOf('full-queue:charm')
  const held = (index: number) => ({
    actions: [{ kind: 'edit' as const, tool: 'Edit', lines: 0, at: AT + index, seed: `held-${index}` }],
    seed: `held-${index}`,
    at: AT + index,
  })
  save.queuedTurns = [1, 2, 3, 4, 5, 6, 7, 8].map(held)
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /8 work turns waiting \(full\)/ })).toBeDefined()

  await pane.unmount()
})

test('the duel command prints a code and resolves a duel link', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const intro = await $.command.run({ command: 'pets', args: 'duel', ...RUN })

  expect(intro.text).toContain('Side Quest duel code')
  expect(intro.text).toContain('/pets duel')

  const opponentCode = duelCodeOf(defaultSave(AT))
  const out = await $.command.run({ command: 'pets', args: `duel ${opponentCode}`, ...RUN })

  expect(out.text).toMatch(/DUEL ·/)
  expect(out.text).toMatch(/Draw!|wins!/)
  expect(out.text).toContain('duel.html?d=')

  const bad = await $.command.run({ command: 'pets', args: 'duel nope', ...RUN })

  expect(bad.text).toBe('That duel code is not valid.')
})

test('the band and pane carry the boss face, stage aura and charm trophy', async ($, on) => {
  const save = defaultSave(AT)
  save.pet.name = 'Mochi'
  save.pet.level = 10
  save.pet.power = 22
  save.boss = bossOf(3)
  save.charm = charmOf('visual-charm')
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: /Mochi the Fox · adult/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /✋ Boss 3 · The Stone Hand/ })).toBeDefined()

  await band.unmount()

  const pane = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await pane.find({ type: 'Text', text: /Evolve 0 · next form Lv\.15/ })).toBeDefined()
  expect(await pane.find({ type: 'Text', text: new RegExp(save.charm.name) })).toBeDefined()

  await pane.unmount()
})

test('a triple draws the celebration line', async ($, on) => {
  const pet = defaultSave(AT).pet
  let seed = ''

  for (let index = 0; index < 500 && seed === ''; index += 1) {
    if (isTriple(strikeOf(pet, null, `triple-${index}`).reels)) seed = `triple-${index}`
  }

  expect(seed).not.toBe('')

  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.tool.call({ tool: 'Edit', file_path: 'src/a.ts', old_string: 'one', new_string: 'two' })
  await $.turn.complete(turnEnd(seed))

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: /✦✦✦ TRIPLE!/ })).toBeDefined()

  await band.unmount()
})

test('a returning save draws the offline nap greeting and is saved', async ($, on) => {
  const save = defaultSave(AT)
  save.pet.level = 4
  save.pet.threshold = 20
  const world = newWorld(save)

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })

  expect(await band.find({ type: 'Text', text: /Fox napped/ })).toBeDefined()
  expect(saveOf(world).pet.xp).toBe(8)

  await band.unmount()
})

test('the card command prints a static share link', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })

  const out = await $.command.run({ command: 'card', args: '--link', ...RUN })

  expect(out.text).toMatch(/^https:\/\/tolgasumer\.github\.io\/side-quest\/card\.html\?d=/)
})

test('the pane opens on /pets', async ($, on) => {
  const world = newWorld()

  stubsOf(on, world)
  await $.session.start({ surface: 'terminal', isInteractive: true, cwd: '/work' })
  await $.command.run({ command: 'pets', args: '', ...RUN })

  expect(world.opens).toContain('side-quest')
})
