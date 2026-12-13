import { expect, test } from 'claude-code/testing'

import { SPECIES } from '../hooks/pets/catalog'
import { spriteLines, spriteRuns, spriteStamp } from '../hooks/pets/sprite'
import { TILE_SPRITES } from '../hooks/pets/tile_sprites'

const INDEX_CHARS = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

test('every species has a complete 16x16 tile sprite', () => {
  for (const species of SPECIES) {
    const sprite = TILE_SPRITES[species.id]

    expect(sprite).toBeDefined()
    expect(sprite?.rows).toHaveLength(16)

    for (const row of sprite?.rows ?? []) {
      expect(row).toHaveLength(16)

      for (const glyph of row) {
        if (glyph === '.') continue
        expect(INDEX_CHARS.indexOf(glyph)).toBeLessThan(sprite?.palette.length ?? 0)
      }
    }
  }
})

test('tile sprites convert to eight half-block rows that fit the pane', () => {
  for (const species of SPECIES) {
    const rows = spriteRuns(species, 1)

    expect(rows).toHaveLength(8)

    let colored = 0

    for (const row of rows) {
      const width = row.reduce((total, run) => total + run.text.length, 0)

      expect(width).toBeLessThanOrEqual(16)
      colored += row.filter(run => run.color !== undefined).length
    }

    expect(colored).toBeGreaterThan(0)
  }
})

test('a grown and a radiant tile sprite recolor the base one', () => {
  const nib = SPECIES.find(species => species.id === 'nib')

  expect(nib).toBeDefined()

  if (nib === undefined) return

  const base = JSON.stringify(spriteRuns(nib, 1))
  const grown = JSON.stringify(spriteRuns(nib, 2))
  const radiant = JSON.stringify(spriteRuns(nib, 3))

  expect(grown).not.toBe(base)
  expect(radiant).not.toBe(base)
  expect(grown).not.toBe(radiant)
})

test('each element has its own grown and radiant palette', () => {
  for (const affinity of ['fire', 'water', 'earth', 'air'] as const) {
    const species = SPECIES.find(candidate => candidate.affinity === affinity)

    expect(species).toBeDefined()

    if (species === undefined) continue

    const base = JSON.stringify(spriteRuns(species, 1))
    const grown = JSON.stringify(spriteRuns(species, 2))
    const radiant = JSON.stringify(spriteRuns(species, 3))

    expect(grown).not.toBe(base)
    expect(radiant).not.toBe(base)
    expect(grown).not.toBe(radiant)
  }
})

test('the radiant line sprite carries the element mark', () => {
  const marks = { fire: '*', water: '~', earth: '#', air: '^' } as const

  for (const affinity of ['fire', 'water', 'earth', 'air'] as const) {
    const species = SPECIES.find(candidate => candidate.affinity === affinity)

    expect(species).toBeDefined()

    if (species === undefined) continue

    expect(spriteLines(species, 'seed', 3).join('\n')).toContain(marks[affinity])
  }
})

test('the line sprite draws five rows at every stage', () => {
  for (const species of SPECIES) {
    expect(spriteLines(species, 'seed', 1)).toHaveLength(5)
    expect(spriteLines(species, 'seed', 2)).toHaveLength(5)
    expect(spriteLines(species, 'seed', 3)).toHaveLength(5)
  }
})

test('the card portrait is a width-safe ascii silhouette over eight rows', () => {
  for (const species of SPECIES) {
    const rows = spriteStamp(species)

    expect(rows.length).toBeGreaterThan(0)
    expect(rows.length).toBeLessThanOrEqual(8)
    expect(rows.some(row => row.trim() !== '')).toBe(true)

    for (const row of rows) {
      expect(row).toHaveLength(16)

      for (const glyph of row) {
        expect('# '.includes(glyph)).toBe(true)
      }
    }
  }
})
