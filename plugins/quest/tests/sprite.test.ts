import { expect, test } from 'claude-code/testing'

import { SPECIES } from '../hooks/quest/catalog'
import { spriteLines, spriteRuns, spriteStamp } from '../hooks/quest/sprite'
import { TILE_SPRITES } from '../hooks/quest/tile_sprites'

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
    const rows = spriteRuns(species, false)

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

test('a prismatic tile sprite recolors the normal one', () => {
  const nib = SPECIES.find(species => species.id === 'nib')

  expect(nib).toBeDefined()

  if (nib === undefined) return

  expect(JSON.stringify(spriteRuns(nib, true))).not.toBe(JSON.stringify(spriteRuns(nib, false)))
})

test('the line sprite still draws five rows for the card and ascii mode', () => {
  for (const species of SPECIES) {
    expect(spriteLines(species, 'seed', false)).toHaveLength(5)
    expect(spriteLines(species, 'seed', true)).toHaveLength(5)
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
