import { expect, test } from 'claude-code/testing'

import { actionOf, deletedLinesOf } from '../hooks/pets/actions'
import { cardText, footerLine, repoNameOf } from '../hooks/pets/card'
import { RARITY_LABELS, SPECIES, speciesByRarity } from '../hooks/pets/catalog'
import { closestTypeOf, typeCollectionsOf } from '../hooks/pets/collections'
import { HATCH_COST, MAX_STARS, SAVE_SCHEMA } from '../hooks/pets/constants'
import {
  activeOwned,
  applyAction,
  completionOf,
  ensureStarter,
  goalOf,
  hatchSpeciesFor,
  pointsOf,
  renameActive,
  setActive,
  speciesForSeed,
  starterFor,
} from '../hooks/pets/engine'
import { cleanNickname, petTitleOf } from '../hooks/pets/names'
import { chooseKeepsake, keepsakeOptionsOf, makeKeepsake, normalizeKeepsake } from '../hooks/pets/keepsake'
import { feedbackOf } from '../hooks/pets/feedback'
import { decodePostcard, encodePostcard, postcardOf, shareUrlOf } from '../hooks/pets/postcard'
import { rankOf } from '../hooks/pets/rank'
import { rollOf } from '../hooks/pets/rng'
import { defaultSave, isFutureSave, mergeSaves, normalizeSave } from '../hooks/pets/save'
import { optionsOf } from '../hooks/pets/settings'
import { spriteLines } from '../hooks/pets/sprite'
import { elementTitleOf, stageFlavorOf, stageLabelOf, stageMarkOf, stageOf } from '../hooks/pets/stage'
import { barOf, cellsOf, clip, eggBarOf, eggTellOf, fit, starsOf } from '../hooks/pets/text'
import type { Action, ToolEvent } from '../hooks/pets/types'

const OPTIONS = optionsOf({})
const AT = 1_700_000_000_000

const toolEvent = (over: Partial<ToolEvent>): ToolEvent => ({
  tool: 'Edit',
  command: '',
  filePath: 'src/a.ts',
  oldText: '',
  newText: '',
  edits: [],
  isError: false,
  at: AT,
  ...over,
})

const actionOfKind = (kind: Action['kind']): Action => ({
  kind,
  tool: 'Bash',
  lines: 0,
  at: AT,
  seed: `${kind}-seed`,
})

test('the catalog is original, unique and spread over four rarities', () => {
  expect(SPECIES.length).toBeGreaterThanOrEqual(12)
  expect(new Set(SPECIES.map(species => species.id)).size).toBe(SPECIES.length)
  expect(new Set(SPECIES.map(species => species.name)).size).toBe(SPECIES.length)

  const rarities = new Set(SPECIES.map(species => species.rarity))

  expect([...rarities].sort()).toEqual(['anomaly', 'common', 'rare', 'uncommon'])

  for (const species of SPECIES) {
    expect(species.name.length).toBeGreaterThan(2)
    expect(species.flavor.length).toBeGreaterThan(10)
    expect(species.grownFlavor?.length ?? 0).toBeGreaterThan(10)
    expect(species.radiantFlavor?.length ?? 0).toBeGreaterThan(10)
    expect(RARITY_LABELS[species.rarity].length).toBeGreaterThan(2)
    expect(species.ascii.length).toBe(1)
  }
})

test('a seeded roll is stable and stays under one', () => {
  for (let index = 0; index < 200; index += 1) {
    const seed = `seed-${index}`
    const first = rollOf(seed)

    expect(first).toBe(rollOf(seed))
    expect(first).toBeGreaterThanOrEqual(0)
    expect(first).toBeLessThan(1)
  }
})

test('a hatch is stable for its seed and belongs to a real species', () => {
  for (let index = 0; index < 100; index += 1) {
    const seed = `hatch-${index}`
    const first = speciesForSeed(seed)

    expect(first).toBe(speciesForSeed(seed))
    expect(SPECIES).toContain(first)
  }
})

test('an edit that removes a hundred lines is a deletion, a smaller one is an edit', () => {
  const small = toolEvent({ oldText: 'one\ntwo', newText: 'one' })
  const large = toolEvent({ oldText: 'x\n'.repeat(120), newText: '' })

  expect(deletedLinesOf(small)).toBe(1)
  expect(actionOf(small, OPTIONS, 'a')?.kind).toBe('edit')
  expect(actionOf(large, OPTIONS, 'b')?.kind).toBe('delete')
  expect(deletedLinesOf(large)).toBeGreaterThanOrEqual(100)
})

test('a multi edit counts what all of its edits remove', () => {
  const event = toolEvent({
    tool: 'MultiEdit',
    edits: [
      { old: 'a\nb\nc', next: 'a' },
      { old: 'x\ny', next: '' },
    ],
  })

  expect(deletedLinesOf(event)).toBe(4)
})

test('a write that only adds lines is an edit', () => {
  const event = toolEvent({ tool: 'Write', oldText: '', newText: 'a\nb\nc' })

  expect(deletedLinesOf(event)).toBe(0)
  expect(actionOf(event, OPTIONS, 'w')?.kind).toBe('edit')
})

test('a green test run, a red one, a commit and other bash each read as they are', () => {
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test' }), OPTIONS, '1')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'pnpm run test -- --watch' }), OPTIONS, '2')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'go test ./...' }), OPTIONS, '3')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test', isError: true }), OPTIONS, '4')?.kind).toBe('test-red')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'git commit -m "x"' }), OPTIONS, '5')?.kind).toBe('commit')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm run build' }), OPTIONS, '6')?.kind).toBe('bash')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'ls -la' }), OPTIONS, '7')).toBeNull()
})

test('reading earns nothing, so the egg cannot be farmed', () => {
  for (const tool of ['Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'TodoWrite']) {
    expect(actionOf(toolEvent({ tool }), OPTIONS, tool)).toBeNull()
  }
})

test('bash signals can be turned off', () => {
  const quiet = optionsOf({ bashSignals: false })

  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test' }), quiet, '1')).toBeNull()
})

test('an extra test pattern counts a test run', () => {
  const custom = optionsOf({ testPattern: 'verify\\.sh' })

  expect(actionOf(toolEvent({ tool: 'Bash', command: './verify.sh' }), custom, '1')?.kind).toBe('test-green')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'make all && ./verify.sh' }), custom, '2')?.kind).toBe('test-green')

  const broken = optionsOf({ testPattern: '(' })

  expect(actionOf(toolEvent({ tool: 'Bash', command: 'make all && ./verify.sh' }), broken, '3')?.kind).toBe('bash')
  expect(actionOf(toolEvent({ tool: 'Bash', command: 'npm test' }), broken, '4')?.kind).toBe('test-green')
})

test('reads and arguments do not masquerade as test runs', () => {
  const bash = (command: string) => actionOf(toolEvent({ tool: 'Bash', command }), OPTIONS, command)

  expect(bash('cat jest.config.js')).toBeNull()
  expect(bash('cat vitest.config.ts')).toBeNull()
  expect(bash('cat tox.ini')).toBeNull()
  expect(bash('echo pytest')).toBeNull()
  expect(bash('grep -r "npm test" .')).toBeNull()
  expect(bash('ls -la')).toBeNull()
  expect(bash('git status')).toBeNull()
  expect(bash('git commit -m "add npm test script"')?.kind).toBe('commit')
  expect(bash('npx vitest run')?.kind).toBe('test-green')
  expect(bash('cd app && npm test')?.kind).toBe('test-green')
  expect(bash('python -m pytest -q')?.kind).toBe('test-green')
  expect(bash('node vitest.config.ts')?.kind).toBe('bash')
})

test('a write that replaces a long file earns the deletion rule', () => {
  const event = toolEvent({ tool: 'Write', oldText: 'x\n'.repeat(120), newText: 'y\n' })

  expect(deletedLinesOf(event)).toBeGreaterThanOrEqual(100)
  expect(actionOf(event, OPTIONS, 'write-delete')?.kind).toBe('delete')
})

test('the point table is make, check, ship', () => {
  expect(pointsOf('edit')).toBe(1)
  expect(pointsOf('delete')).toBe(4)
  expect(pointsOf('test-green')).toBe(3)
  expect(pointsOf('test-red')).toBe(0)
  expect(pointsOf('commit')).toBe(5)
  expect(pointsOf('bash')).toBe(0)
})

test('an earning action names itself for the band', () => {
  expect(feedbackOf('edit')).toEqual({ label: '+1 edit', kind: 'edit', points: 1 })
  expect(feedbackOf('delete')).toEqual({ label: '+4 delete', kind: 'delete', points: 4 })
  expect(feedbackOf('test-green')).toEqual({ label: '+3 test', kind: 'test-green', points: 3 })
  expect(feedbackOf('commit')).toEqual({ label: '+5 commit', kind: 'commit', points: 5 })
  expect(feedbackOf('test-red')).toBeNull()
  expect(feedbackOf('bash')).toBeNull()
})

test('ten points hatch exactly one pet', () => {
  let save = defaultSave(AT)

  save = applyAction(save, actionOfKind('commit')).save
  expect(save.progress).toBe(5)
  expect(save.roster).toHaveLength(0)

  save = applyAction(save, actionOfKind('commit')).save
  expect(save.progress).toBe(0)
  expect(save.roster).toHaveLength(1)
  expect(save.hatches).toBe(1)
  expect(save.stats.hatches).toBe(1)
})

test('progress carries the overflow into the next egg', () => {
  let save = defaultSave(AT)

  save.progress = HATCH_COST - 1
  save = applyAction(save, actionOfKind('commit')).save

  expect(save.progress).toBe(4)
  expect(save.roster).toHaveLength(1)
})

test('a duplicate adds a star, and a third star makes it prismatic', () => {
  const seed = 'dup-seed'
  const species = speciesForSeed(`${seed}:hatch:0`)
  let save = defaultSave(AT)

  save.roster.push({ speciesId: species.id, stars: 1, genomeSeed: 'g', firstFoundAt: AT, lastFoundAt: AT })
  save.activeSpeciesId = species.id
  save.progress = HATCH_COST - 1

  const first = applyAction(save, { ...actionOfKind('edit'), seed })

  expect(first.hatches).toHaveLength(1)
  expect(first.hatches[0]?.isNew).toBe(false)
  expect(first.hatches[0]?.stage).toBe(2)
  expect(first.hatches[0]?.isEvolution).toBe(true)
  expect(first.hatches[0]?.label).toContain('grew up')
  expect(first.save.roster[0]?.stars).toBe(2)
  expect(first.save.stats.duplicates).toBe(1)

  const twoStar = defaultSave(AT)

  twoStar.roster.push({ speciesId: species.id, stars: 2, genomeSeed: 'g', firstFoundAt: AT, lastFoundAt: AT })
  twoStar.activeSpeciesId = species.id
  twoStar.progress = HATCH_COST - 1

  const second = applyAction(twoStar, { ...actionOfKind('edit'), seed })

  expect(second.save.roster[0]?.stars).toBe(3)
  expect(second.hatches[0]?.stage).toBe(3)
  expect(second.hatches[0]?.isEvolution).toBe(true)
  expect(second.hatches[0]?.isPrismatic).toBe(true)
  expect(second.hatches[0]?.label).toContain('became radiant')
})

test('a creature never climbs past three stars', () => {
  const seed = 'max-seed'
  const species = speciesForSeed(`${seed}:hatch:0`)
  const save = defaultSave(AT)

  for (const each of SPECIES) {
    save.roster.push({ speciesId: each.id, stars: 3, genomeSeed: 'g', firstFoundAt: AT, lastFoundAt: AT })
  }
  save.progress = HATCH_COST - 1

  const outcome = applyAction(save, { ...actionOfKind('edit'), seed })
  const kept = outcome.save.roster.find(entry => entry.speciesId === species.id)

  expect(kept?.stars).toBe(3)
  expect(outcome.hatches[0]?.species.id).toBe(species.id)
  expect(outcome.hatches[0]?.stage).toBe(3)
  expect(outcome.hatches[0]?.isEvolution).toBe(false)
  expect(outcome.hatches[0]?.isPrismatic).toBe(true)
  expect(outcome.hatches[0]?.label).toContain('already radiant')
})

test('a maxed creature steps aside for an unseen one of its rarity', () => {
  let chosen: { seed: string; species: ReturnType<typeof speciesForSeed> } | null = null

  for (let index = 0; index < 100 && chosen === null; index += 1) {
    const seed = `bias-${index}`
    const species = speciesForSeed(`${seed}:hatch:0`)

    if (speciesByRarity(species.rarity).length > 1) chosen = { seed, species }
  }

  expect(chosen).not.toBeNull()

  if (chosen === null) return

  const save = defaultSave(AT)

  save.roster.push({
    speciesId: chosen.species.id,
    stars: 3,
    genomeSeed: 'g',
    firstFoundAt: AT,
    lastFoundAt: AT,
  })
  save.progress = HATCH_COST - 1

  const outcome = applyAction(save, { ...actionOfKind('edit'), seed: chosen.seed })
  const hatch = outcome.hatches[0]

  expect(hatch?.species.id).not.toBe(chosen.species.id)
  expect(hatch?.species.rarity).toBe(chosen.species.rarity)
  expect(hatch?.isNew).toBe(true)
  expect(hatchSpeciesFor(`${chosen.seed}:hatch:0`, [])).toBe(chosen.species)
})

test('a familiar earns an element title as it grows', () => {
  const fire = SPECIES.find(entry => entry.affinity === 'fire')!

  const base = { speciesId: fire.id, stars: 1, genomeSeed: 'g', firstFoundAt: AT, lastFoundAt: AT }

  expect(petTitleOf(base, fire)).toBe(fire.name)
  expect(petTitleOf({ ...base, stars: 2 }, fire)).toBe(`${fire.name} the Kindled`)
  expect(petTitleOf({ ...base, stars: 3 }, fire)).toBe(`${fire.name} the Beacon`)
  expect(petTitleOf({ ...base, stars: 3, nickname: 'Biscuit' }, fire)).toBe('Biscuit the Beacon')
  expect(elementTitleOf('water', 1)).toBe('')
  expect(elementTitleOf('water', 2)).toBe('the Tidal')
  expect(elementTitleOf('water', 3)).toBe('the Deep')
})

test('a red test costs nothing and breaks nothing', () => {
  let save = defaultSave(AT)

  save = applyAction(save, actionOfKind('test-green')).save
  const before = save.progress
  const red = applyAction(save, actionOfKind('test-red'))

  save = red.save

  expect(save.progress).toBe(before)
  expect(save.stats.testsRed).toBe(1)
  expect(red.notes).toHaveLength(0)
  expect(save.log).toHaveLength(1)
  expect(save.log[0]?.text).toBe('Tests passed (+3)')
})

test('a repo-seeded starter is common, deterministic and added once', () => {
  const first = ensureStarter(defaultSave(AT), '/work/repo', AT)

  expect(first.roster).toHaveLength(1)
  expect(first.hatches).toBe(0)
  expect(first.activeSpeciesId).toBe(first.roster[0]?.speciesId)
  expect(first.roster[0]?.speciesId).toBe(starterFor('/work/repo').id)
  expect(speciesByRarity('common').some(species => species.id === first.roster[0]?.speciesId)).toBe(true)
  expect(ensureStarter(first, '/work/repo', AT)).toBe(first)

  const again = ensureStarter(defaultSave(AT), '/work/repo', AT)

  expect(again.roster[0]?.speciesId).toBe(first.roster[0]?.speciesId)
})

test('setActive chooses an owned species and ignores the rest', () => {
  const save = defaultSave(AT)

  save.roster.push(
    { speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: AT, lastFoundAt: AT },
    { speciesId: 'mossbit', stars: 1, genomeSeed: 'b', firstFoundAt: AT, lastFoundAt: AT },
  )
  save.activeSpeciesId = 'nib'

  expect(setActive(save, 'mossbit', AT).activeSpeciesId).toBe('mossbit')
  expect(setActive(save, 'nope', AT)).toBe(save)
  expect(activeOwned(save)?.speciesId).toBe('nib')
})

test('a damaged save keeps what it can and refuses what it cannot', () => {
  const raw = {
    activeSpeciesId: 'missing',
    progress: 25,
    hatches: 4.9,
    roster: [
      { speciesId: 'nib', stars: 99, genomeSeed: '', firstFoundAt: 10 },
      { speciesId: 'nib', stars: 2 },
      { speciesId: 'nope' },
      'junk',
    ],
    stats: { edits: 3, commits: 2 },
    log: [{ at: 1, text: 'hi' }, { at: 2, text: '' }],
  }
  const save = normalizeSave(raw, AT)

  expect(save.roster).toHaveLength(1)
  expect(save.roster[0]?.stars).toBe(3)
  expect(save.activeSpeciesId).toBe('nib')
  expect(save.progress).toBe(HATCH_COST - 1)
  expect(save.hatches).toBe(4)
  expect(save.stats.edits).toBe(3)
  expect(save.stats.commits).toBe(2)
  expect(save.log).toHaveLength(1)
})

test('a save that is not an object becomes a fresh one', () => {
  for (const raw of [null, undefined, 7, 'text', []]) {
    const save = normalizeSave(raw, AT)

    expect(save.roster).toEqual([])
    expect(save.progress).toBe(0)
    expect(save.hatches).toBe(0)
  }
})

test('an old miso save loads as cinder', () => {
  const save = normalizeSave(
    {
      activeSpeciesId: 'miso',
      roster: [{ speciesId: 'miso', stars: 2, genomeSeed: 'old', firstFoundAt: 1, lastFoundAt: 1 }],
    },
    AT,
  )

  expect(save.roster[0]?.speciesId).toBe('cinder')
  expect(save.roster[0]?.stars).toBe(2)
  expect(save.activeSpeciesId).toBe('cinder')
})

test('two saves merge their guides, counters and logs without duplicates', () => {
  const left = defaultSave(AT)
  const right = defaultSave(AT)

  left.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: 10, lastFoundAt: 10 })
  right.roster.push({ speciesId: 'mossbit', stars: 2, genomeSeed: 'b', firstFoundAt: 5, lastFoundAt: 20 })
  left.activeSpeciesId = 'nib'
  left.stats.commits = 2
  right.stats.edits = 4
  left.log.push({ at: 1, text: 'a' })
  right.log.push({ at: 1, text: 'a' }, { at: 2, text: 'b' })

  const merged = mergeSaves(left, right)

  expect(merged.roster.map(entry => entry.speciesId).sort()).toEqual(['mossbit', 'nib'])
  expect(merged.stats.commits).toBe(2)
  expect(merged.stats.edits).toBe(4)
  expect(merged.log.map(entry => entry.text)).toEqual(['b', 'a'])
  expect(merged.activeSpeciesId).toBe('nib')
})

test('a nickname is trimmed, capped and kept through a merge', () => {
  expect(cleanNickname('  Mochi  ')).toBe('Mochi')
  expect(cleanNickname('a'.repeat(40))).toBe('a'.repeat(16))
  expect(cleanNickname('   ')).toBe('')

  const stored = normalizeSave(
    {
      roster: [
        { speciesId: 'nib', stars: 1, nickname: '  Mochi  ' },
        { speciesId: 'mossbit', stars: 1, nickname: 'a'.repeat(40) },
        { speciesId: 'prismite', stars: 1, nickname: '   ' },
      ],
    },
    AT,
  )

  expect(stored.roster[0]?.nickname).toBe('Mochi')
  expect(stored.roster[1]?.nickname).toBe('a'.repeat(16))
  expect(stored.roster[2]?.nickname).toBeUndefined()

  const local = defaultSave(AT)
  const remote = defaultSave(AT)

  local.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'a', nickname: 'Mochi', firstFoundAt: 1, lastFoundAt: 1 })
  remote.roster.push({ speciesId: 'nib', stars: 2, genomeSeed: 'a', nickname: 'Clover', firstFoundAt: 1, lastFoundAt: 2 })

  expect(mergeSaves(local, remote).roster[0]?.nickname).toBe('Mochi')

  const bare = defaultSave(AT)

  bare.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'a', firstFoundAt: 1, lastFoundAt: 1 })

  expect(mergeSaves(bare, remote).roster[0]?.nickname).toBe('Clover')

  const cleared = defaultSave(AT)

  cleared.roster.push({
    speciesId: 'nib',
    stars: 1,
    genomeSeed: 'a',
    nicknameAt: 2,
    firstFoundAt: 1,
    lastFoundAt: 1,
  })
  remote.roster[0]!.nicknameAt = 1

  expect(mergeSaves(cleared, remote).roster[0]?.nickname).toBeUndefined()
})

test('renaming the active pet changes the card and can be cleared', () => {
  const save = ensureStarter(defaultSave(AT), '/work/vibe-pets', AT)
  const species = SPECIES.find(candidate => candidate.id === save.roster[0]?.speciesId)
  const named = renameActive(save, '  Mochi  ', AT)
  const card = cardText(named, OPTIONS, 'vibe-pets')
  const footer = footerLine(named, OPTIONS, 'vibe-pets')

  expect(species).toBeDefined()
  expect(named.roster[0]?.nickname).toBe('Mochi')
  expect(card).toContain('Mochi')
  expect(card).not.toContain(species?.name ?? '')
  expect(footer).toContain('Mochi')
  expect(renameActive(named, '   ', AT).roster[0]?.nickname).toBeUndefined()
  expect(renameActive(save, 'anything', AT)).not.toBe(save)
})

test('a stored nickname with a non-ascii glyph still gives a plain ascii card', () => {
  const save = ensureStarter(defaultSave(AT), '/work/vibe-pets', AT)
  const named = renameActive(save, 'Mochi 🐾', AT)
  const card = cardText(named, OPTIONS, 'vibe-pets')

  expect(card).toContain('Mochi ?')

  for (const glyph of card) expect(glyph.codePointAt(0) ?? 0).toBeLessThan(128)
})

test('a postcard round-trips the active pet and the work', () => {
  const save = ensureStarter(defaultSave(AT), '/work/vibe-pets', AT)

  save.roster[0]!.nickname = 'Mochi'
  save.stats.hatches = 12
  save.stats.edits = 34
  save.stats.testsGreen = 5
  save.stats.commits = 6

  const card = postcardOf(save, OPTIONS, 'vibe-pets')

  expect(card).not.toBeNull()

  if (card === null) return

  expect(card.s).toBe(save.roster[0]?.speciesId)
  expect(card.t).toContain('Mochi')
  expect(card.p).toBe('vibe-pets')
  expect(card.st).toBe(1)
  expect(card.e).toBe(34)
  expect(card.te).toBe(5)
  expect(card.c).toBe(6)

  const code = encodePostcard(card)

  expect(code).toMatch(/^[A-Za-z0-9_-]+$/)
  expect(decodePostcard(code)).toEqual(card)
  expect(shareUrlOf(code, 'https://example.test/card.html')).toBe(
    `https://example.test/card.html?d=${code}`,
  )
})

test('a postcard keeps a unicode nickname and rejects unknown pets', () => {
  const save = ensureStarter(defaultSave(AT), '/work/vibe-pets', AT)

  save.roster[0]!.nickname = 'Mochi 🐾'
  const card = postcardOf(save, OPTIONS, 'vibe-pets')

  expect(card).not.toBeNull()

  if (card === null) return

  expect(decodePostcard(encodePostcard(card))?.t).toContain('Mochi 🐾')
  expect(decodePostcard('nope')).toBeNull()
  expect(decodePostcard(encodePostcard({ ...card, s: 'missing' }))).toBeNull()
  expect(postcardOf(defaultSave(AT), OPTIONS, null)).toBeNull()
})

test('a save from a newer build is recognized instead of downgraded', () => {
  expect(isFutureSave({ schemaVersion: SAVE_SCHEMA + 1 })).toBe(true)
  expect(isFutureSave({ schemaVersion: SAVE_SCHEMA })).toBe(false)
  expect(isFutureSave({})).toBe(false)
  expect(isFutureSave(null)).toBe(false)
})

test('bad settings fall back to safe defaults', () => {
  const raw = {
    keeperName: '   ',
    panel: 'sometimes',
    glyphs: 'blocks',
    testPattern: 3,
    bashSignals: false,
  } as unknown as Parameters<typeof optionsOf>[0]
  const options = optionsOf(raw)

  expect(options.keeperName).toBe('You')
  expect(options.panel).toBe('command')
  expect(options.glyphs).toBe('emoji')
  expect(options.testPattern).toBe('')
  expect(options.bashSignals).toBe(false)
})

test('the field guide counts found species out of the catalog', () => {
  const save = ensureStarter(defaultSave(AT), '/work/repo', AT)

  expect(completionOf(save)).toEqual({ found: 1, total: SPECIES.length })
})

test('keeper ranks follow hatches and stop at Vibe Legend', () => {
  expect(rankOf(0)).toMatchObject({
    name: 'New Keeper',
    level: 1,
    nextName: 'Field Keeper',
    nextAt: 10,
    toNext: 10,
  })
  expect(rankOf(10)).toMatchObject({
    name: 'Field Keeper',
    level: 10,
    nextName: 'Collector',
    toNext: 15,
  })
  expect(rankOf(43)).toMatchObject({
    name: 'Collector',
    level: 43,
    nextName: 'Zookeeper',
    toNext: 7,
  })
  expect(rankOf(100)).toMatchObject({ name: 'Vibe Legend', level: 100, nextName: null, toNext: null })
  expect(rankOf(150)).toMatchObject({ name: 'Vibe Legend', level: 100 })
})

test('the next goal points at a type that is one pet away', () => {
  const save = defaultSave(AT)

  save.roster.push(
    { speciesId: 'nib', stars: 1, genomeSeed: 'bloop', firstFoundAt: AT, lastFoundAt: AT },
    { speciesId: 'prismite', stars: 1, genomeSeed: 'prism', firstFoundAt: AT, lastFoundAt: AT },
    { speciesId: 'ripple', stars: 1, genomeSeed: 'ripple', firstFoundAt: AT, lastFoundAt: AT },
  )
  save.activeSpeciesId = 'nib'

  const collections = typeCollectionsOf(save)

  expect(collections.find(collection => collection.affinity === 'water')).toMatchObject({
    label: 'Water',
    found: 3,
    total: 4,
    complete: false,
  })
  expect(collections.find(collection => collection.affinity === 'fire')).toMatchObject({
    found: 0,
    total: 4,
  })
  expect(closestTypeOf(save)).toMatchObject({ affinity: 'water', found: 3, total: 4 })
  expect(goalOf(save)).toBe('Find 1 more Water pet')

  save.roster.push({ speciesId: 'frost', stars: 1, genomeSeed: 'frost', firstFoundAt: AT, lastFoundAt: AT })

  expect(closestTypeOf(save)).toBeNull()
  expect(goalOf(save)).toBe(`Find ${SPECIES.length - 4} more pets`)
})

test('a new pet that completes a type records the finish', () => {
  let seed = ''

  for (let index = 0; index < 500 && seed === ''; index += 1) {
    const candidate = `type-${index}`

    if (speciesForSeed(`${candidate}:hatch:0`).id === 'frost') seed = candidate
  }

  expect(seed).not.toBe('')

  if (seed === '') return

  const save = defaultSave(AT)

  save.roster.push(
    { speciesId: 'nib', stars: 1, genomeSeed: 'bloop', firstFoundAt: AT, lastFoundAt: AT },
    { speciesId: 'prismite', stars: 1, genomeSeed: 'prism', firstFoundAt: AT, lastFoundAt: AT },
    { speciesId: 'ripple', stars: 1, genomeSeed: 'ripple', firstFoundAt: AT, lastFoundAt: AT },
  )
  save.activeSpeciesId = 'nib'
  save.progress = HATCH_COST - 1

  const outcome = applyAction(save, { ...actionOfKind('edit'), seed })
  const hatch = outcome.hatches[0]

  expect(hatch?.species.id).toBe('frost')
  expect(hatch?.completedType).toBe('water')
  expect(outcome.save.log.some(entry => entry.text === 'Water collection complete!')).toBe(true)
})

test('the next goal finishes the guide before mastery', () => {
  const full = defaultSave(AT)

  full.roster = SPECIES.map(species => ({
    speciesId: species.id,
    stars: 1,
    genomeSeed: species.id,
    firstFoundAt: AT,
    lastFoundAt: AT,
  }))
  full.activeSpeciesId = SPECIES[0]?.id ?? null

  expect(goalOf(full)).toMatch(/^Take .+ to three stars$/)

  for (const entry of full.roster) entry.stars = 3

  expect(goalOf(full)).toBe('Hatch 10 more for Field Keeper')

  full.stats.hatches = 43

  expect(goalOf(full)).toBe('Hatch 7 more for Zookeeper')

  full.stats.hatches = 100

  expect(goalOf(full)).toBeNull()
})

test('a rank-up offers three keepsake eggs', () => {
  const save = defaultSave(AT)

  save.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'nib', firstFoundAt: AT, lastFoundAt: AT })
  save.activeSpeciesId = 'nib'
  save.hatches = 9
  save.stats.hatches = 9
  save.progress = HATCH_COST - 1

  const outcome = applyAction(save, { ...actionOfKind('edit'), seed: 'rank-up' })
  const next = outcome.save
  const keepsake = next.keepsake

  expect(keepsake).toBeDefined()

  if (keepsake === undefined || keepsake === null) return

  expect(keepsake.speciesIds.length).toBeGreaterThan(0)
  expect(keepsake.speciesIds.length).toBeLessThanOrEqual(3)
  expect(new Set(keepsake.speciesIds).size).toBe(keepsake.speciesIds.length)
  expect(keepsake.chosen).toBeNull()
  expect(next.log.some(entry => entry.text.includes('Keepsake egg ready'))).toBe(true)
  expect(goalOf(next)).toBe('Pick a keepsake egg')
})

test('a chosen keepsake guides the next hatch', () => {
  const save = defaultSave(AT)

  save.roster.push({ speciesId: 'nib', stars: 1, genomeSeed: 'nib', firstFoundAt: AT, lastFoundAt: AT })
  save.activeSpeciesId = 'nib'
  save.hatches = 9
  save.stats.hatches = 9
  save.progress = HATCH_COST - 1

  const ranked = applyAction(save, { ...actionOfKind('edit'), seed: 'rank-up' }).save
  const keepsake = ranked.keepsake

  expect(keepsake).toBeDefined()

  if (keepsake === undefined || keepsake === null) return

  const picked = keepsake.speciesIds[0]

  expect(picked).toBeDefined()

  if (picked === undefined) return

  const chosen = chooseKeepsake(ranked, picked, AT + 1)

  expect(chosen.keepsake?.chosen).toBe(picked)
  expect(goalOf(chosen)).toMatch(/^Hatch the keepsake: /)

  chosen.progress = HATCH_COST - 1

  const outcome = applyAction(chosen, { ...actionOfKind('edit'), seed: 'guided' })
  const hatch = outcome.hatches[0]

  expect(hatch?.species.id).toBe(picked)
  expect(hatch?.isKeepsake).toBe(true)
  expect(hatch?.label).toContain('Keepsake hatch')
  expect(outcome.save.keepsake).toBeUndefined()
})

test('a complete guide offers star-up keepsakes, then none', () => {
  const full = defaultSave(AT)

  full.roster = SPECIES.map(species => ({
    speciesId: species.id,
    stars: 1,
    genomeSeed: species.id,
    firstFoundAt: AT,
    lastFoundAt: AT,
  }))
  full.activeSpeciesId = SPECIES[0]?.id ?? null

  const keepsake = makeKeepsake(full, AT)

  expect(keepsake).not.toBeNull()
  expect(keepsake?.speciesIds.length).toBe(3)

  for (const id of keepsake?.speciesIds ?? []) {
    expect(SPECIES.some(species => species.id === id)).toBe(true)
  }

  full.keepsake = keepsake
  full.roster[0]!.stars = MAX_STARS

  expect(keepsakeOptionsOf(full).some(species => species.id === full.roster[0]?.speciesId)).toBe(false)

  for (const entry of full.roster) entry.stars = MAX_STARS

  expect(makeKeepsake(full, AT)).toBeNull()
})

test('a keepsake is normalized and survives a merge from the newer save', () => {
  expect(
    normalizeKeepsake({ speciesIds: ['nib', 'nib', 'nope', 'mossbit'], chosen: 'nope', at: 5 }),
  ).toEqual({ at: 5, speciesIds: ['nib', 'mossbit'], chosen: null })
  expect(normalizeKeepsake({ speciesIds: [] })).toBeNull()
  expect(normalizeKeepsake({ speciesIds: ['nib'], chosen: 'nib' })?.chosen).toBe('nib')

  const older = defaultSave(AT)

  older.updatedAt = AT
  older.keepsake = { at: 1, speciesIds: ['nib'], chosen: null }

  const newer = defaultSave(AT)

  newer.updatedAt = AT + 1
  newer.keepsake = { at: 2, speciesIds: ['mossbit'], chosen: 'mossbit' }

  expect(mergeSaves(older, newer).keepsake).toEqual(newer.keepsake)
  expect(mergeSaves(newer, older).keepsake).toEqual(newer.keepsake)

  const used = defaultSave(AT)

  used.updatedAt = AT + 2

  expect(mergeSaves(newer, used).keepsake).toBeUndefined()
})

test('stages follow stars and carry their own flavor', () => {
  expect(stageOf(1)).toBe(1)
  expect(stageOf(2)).toBe(2)
  expect(stageOf(3)).toBe(3)
  expect(stageOf(4)).toBe(3)
  expect(stageLabelOf(1)).toBe('')
  expect(stageLabelOf(2)).toBe('grown')
  expect(stageLabelOf(3)).toBe('radiant')
  expect(stageMarkOf(2)).toBe('✧')
  expect(stageMarkOf(3, true)).toBe('*')

  const species = SPECIES[0]

  expect(species).toBeDefined()

  if (species === undefined) return

  expect(stageFlavorOf(species, 1)).toBe(species.flavor)
  expect(stageFlavorOf(species, 2)).toBe(species.grownFlavor)
  expect(stageFlavorOf(species, 3)).toBe(species.radiantFlavor)
})

test('the card fits its frame and names the keeper, the pet and the project', () => {
  const save = ensureStarter(defaultSave(AT), '/work/vibe-pets', AT)
  const species = SPECIES.find(candidate => candidate.id === save.roster[0]?.speciesId)
  const card = cardText(save, OPTIONS, 'vibe-pets')
  const lines = card.split('\n')
  const widths = new Set(lines.map(cellsOf))

  expect(widths.size).toBe(1)
  expect(card).toContain('VIBE PETS')
  expect(card).toContain('KEEPER')
  expect(card).toContain('PROJECT')
  expect(card).toContain('RANK')
  expect(card).toContain('vibe-pets')
  expect(species).toBeDefined()
  expect(card).toContain(species?.name ?? '')
  expect(lines.length).toBeGreaterThan(12)
})

test('a grown pet and a radiant pet carry their element title on the card', () => {
  const save = defaultSave(AT)

  save.roster = [{ speciesId: 'nib', stars: 2, genomeSeed: 'nib', firstFoundAt: AT, lastFoundAt: AT }]
  save.activeSpeciesId = 'nib'

  expect(cardText(save, OPTIONS, 'repo')).toContain('Bloop the Tidal')

  save.roster[0]!.stars = 3

  expect(cardText(save, OPTIONS, 'repo')).toContain('Bloop the Deep')
})

test('an anomaly familiar gets a starred card frame', () => {
  const save = defaultSave(AT)

  save.roster = [
    { speciesId: 'gilded-wisp', stars: 1, genomeSeed: 'halo', firstFoundAt: AT, lastFoundAt: AT },
  ]
  save.activeSpeciesId = 'gilded-wisp'

  const card = cardText(save, OPTIONS, 'repo')
  const lines = card.split('\n')

  expect(lines[0]).toBe(`+${'*'.repeat(46)}+`)
  expect(lines.at(-1)).toBe(lines[0])
  expect(new Set(lines.map(cellsOf)).size).toBe(1)
})

test('the share card is plain ASCII, with or without a familiar', () => {
  const withFamiliar = ensureStarter(defaultSave(AT), '/work/vibe-pets', AT)

  for (const save of [withFamiliar, defaultSave(AT)]) {
    const card = cardText(save, OPTIONS, 'vibe-pets')

    for (const glyph of card) expect(glyph.codePointAt(0) ?? 0).toBeLessThan(128)
  }

  const asciiFooter = footerLine(withFamiliar, optionsOf({ glyphs: 'ascii' }), 'repo')

  for (const glyph of asciiFooter) expect(glyph.codePointAt(0) ?? 0).toBeLessThan(128)

  const decorated = cardText(
    withFamiliar,
    optionsOf({ keeperName: 'Tolga 🫧 Sümer' }),
    'café 🫧',
  )

  for (const glyph of decorated) expect(glyph.codePointAt(0) ?? 0).toBeLessThan(128)
  expect(decorated).toContain('Tolga ? Sumer')
})

test('ascii-mode line sprites are plain ASCII', () => {
  for (const species of SPECIES) {
    for (const stage of [1, 2, 3] as const) {
      for (const line of spriteLines(species, 'genome-seed', stage)) {
        for (const glyph of line) expect(glyph.codePointAt(0) ?? 0).toBeLessThan(128)
      }
    }
  }
})

test('the repo line reads the last path segment from either separator', () => {
  expect(repoNameOf('D:\\work\\vibe-pets')).toBe('vibe-pets')
  expect(repoNameOf('/home/me/game/')).toBe('game')
  expect(repoNameOf('D:\\work\\vibe-pets\\')).toBe('vibe-pets')
  expect(repoNameOf('C:\\Users\\me')).toBeNull()
  expect(repoNameOf('/home/me')).toBeNull()
  expect(repoNameOf('/Users/me')).toBeNull()
  expect(repoNameOf('C:\\')).toBeNull()
  expect(repoNameOf('')).toBeNull()
})

test('the footer is one line with the familiar, the repo and the egg count', () => {
  const save = ensureStarter(defaultSave(AT), '/work/repo', AT)
  const species = SPECIES.find(candidate => candidate.id === save.roster[0]?.speciesId)
  const footer = footerLine(save, OPTIONS, 'repo')

  expect(footer).not.toContain('\n')
  expect(footer).toContain(species?.name ?? '')
  expect(footer).toContain('repo')
  expect(footer).toContain(`${SPECIES.length}`)

  const folded = footerLine(save, OPTIONS, 'café/ Pokémon')

  expect(folded).toContain('cafe/ Pokemon')
  expect(folded).not.toContain('é')
})

test('the egg hints when it is nearly ready', () => {
  expect(eggTellOf(0)).toBe('edit to fill')
  expect(eggTellOf(5)).toBeNull()
  expect(eggTellOf(HATCH_COST - 3)).toBe('warm')
  expect(eggTellOf(HATCH_COST - 2)).toBe('wobbling')
  expect(eggTellOf(HATCH_COST - 1)).toBe('one to go')
  expect(eggTellOf(HATCH_COST)).toBeNull()
})

test('the egg bar cracks only near the hatch', () => {
  expect(eggBarOf(3, 10, 'ascii')).toBe(barOf(0.3, 10, 'ascii'))
  expect(eggBarOf(7, 10, 'ascii')).toContain('\\')
  expect(eggBarOf(9, 10, 'ascii').match(/\\/g)?.length).toBe(2)
  expect(cellsOf(eggBarOf(9, 10, 'emoji'))).toBe(10)
  expect(eggBarOf(9, 10, 'emoji')).toContain('╲')
  expect(eggBarOf(0, 10, 'emoji')).toBe(barOf(0, 10, 'emoji'))
})

test('a bar fills in proportion and never past its ends', () => {
  expect(barOf(0, 8, 'emoji')).toBe('░░░░░░░░')
  expect(barOf(1, 8, 'emoji')).toBe('████████')
  expect(barOf(0.5, 8, 'emoji')).toBe('████░░░░')
  expect(barOf(2, 8, 'ascii')).toBe('========')
  expect(barOf(-1, 8, 'ascii')).toBe('--------')
  expect(barOf(Number.NaN, 8, 'ascii')).toBe('--------')
})

test('stars read at three and stop there', () => {
  expect(starsOf(1, 'ascii')).toBe('*--')
  expect(starsOf(3, 'ascii')).toBe('***')
  expect(starsOf(9, 'ascii')).toBe('***')
  expect(starsOf(0, 'emoji')).toBe('☆☆☆')
})

test('a wide glyph takes two cells, and a cut line ends in an ellipsis', () => {
  expect(cellsOf('abc')).toBe(3)
  expect(cellsOf('🦉')).toBe(2)
  expect(cellsOf('a🦉b')).toBe(4)
  expect(fit('ab', 4)).toBe('ab  ')
  expect(clip('abcdef', 4)).toBe('abc…')
  expect(clip('ab', 4)).toBe('ab')
  expect(cellsOf(clip('abcdef', 4))).toBeLessThanOrEqual(4)
})
