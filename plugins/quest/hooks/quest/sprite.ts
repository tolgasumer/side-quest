import type { Body, Species } from './types'
import { hashOf } from './rng'
import { TILE_SPRITES } from './tile_sprites'

/** Five-row abstract shapes. No creature is traced from another game. */
const TEMPLATES: Record<Body, readonly string[]> = {
  blob: [
    '  ╭───╮  ',
    '  │ {eye} │  ',
    ' ╭┴───┴╮ ',
    ' │  {accent}  │ ',
    ' ╰─────╯ ',
  ],
  quad: [
    '  ╭─╮ ╭─╮  ',
    '  │ {eye} {eye} │  ',
    '  ╰─┬─┬─╯  ',
    '    │{accent}│    ',
    '   ╰─┴─╯   ',
  ],
  bird: [
    '    ╭─╮    ',
    '   ╭┤ {eye}│   ',
    '   │╰─┬╯   ',
    '   ╰─┬╯    ',
    '     {accent}     ',
  ],
  serpent: [
    '    ╭──╮    ',
    '   ╭┤ {eye}│   ',
    '   │╰──╯   ',
    '   ╰─╮     ',
    '     ╰─{accent}   ',
  ],
  shard: [
    '    ╱╲    ',
    '   ╱ {eye}╲   ',
    '  ╱  {accent} ╲  ',
    '  ╲    ╱  ',
    '   ╲╱   ',
  ],
  moth: [
    '  ╱╲   ╱╲  ',
    ' ╱  ╲ ╱  ╲ ',
    ' ╲ {eye} ╲╱ {eye} ╱ ',
    '  ╲  {accent}  ╱  ',
    '   ╲╱╲╱   ',
  ],
}

const EYES: readonly string[] = ['o', 'O', '0', '@', '*']
const ACCENTS: readonly string[] = ['*', '+', '#', '%', '~', '^', 'x']

/**
 * A patchling's five-line sprite. The seed varies the eye and the carried
 * accent; a three-star patchling is prismatic.
 */
export function spriteLines(species: Species, genomeSeed: string, isPrismatic: boolean): readonly string[] {
  const hash = hashOf(`${species.id}:${genomeSeed}`)
  const eye = EYES[hash % EYES.length] ?? 'o'
  const accent = isPrismatic ? '*' : (ACCENTS[(hash >>> 8) % ACCENTS.length] ?? '*')
  const template = TEMPLATES[species.body]

  return template.map(line => line.replaceAll('{eye}', eye).replaceAll('{accent}', accent))
}

/** One run of half-block text: a fg color for the glyph, a bg color where a cell's lower pixel shows through. */
export type SpriteRun = { text: string; color?: string; backgroundColor?: string }

const INDEX_CHARS = '123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function rotateHue(hex: string, degrees: number): string {
  const r = Number.parseInt(hex.slice(1, 3), 16) / 255
  const g = Number.parseInt(hex.slice(3, 5), 16) / 255
  const b = Number.parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2

  if (max === min) return hex

  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue: number

  if (max === r) hue = ((g - b) / delta + (g < b ? 6 : 0)) * 60
  else if (max === g) hue = ((b - r) / delta + 2) * 60
  else hue = ((r - g) / delta + 4) * 60

  hue = (hue + degrees + 360) % 360
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
  const m = lightness - chroma / 2
  const sector = Math.floor(hue / 60)
  const rgb =
    sector === 0
      ? [chroma, x, 0]
      : sector === 1
        ? [x, chroma, 0]
        : sector === 2
          ? [0, chroma, x]
          : sector === 3
            ? [0, x, chroma]
            : sector === 4
              ? [x, 0, chroma]
              : [chroma, 0, x]
  const channel = (value: number): string =>
    Math.round((value + m) * 255)
      .toString(16)
      .padStart(2, '0')

  return `#${channel(rgb[0] ?? 0)}${channel(rgb[1] ?? 0)}${channel(rgb[2] ?? 0)}`
}

/**
 * The familiar-tab sprite: the species' tile as eight rows of colored half-block runs.
 * Two pixel rows share one text cell — `▀` carries the top pixel as its color and the
 * bottom pixel as its background. A three-star patchling is prismatic: every color is
 * hue-rotated, so the variant reads at a glance. Card and ASCII keep `spriteLines`.
 */
export function spriteRuns(species: Species, isPrismatic: boolean): readonly (readonly SpriteRun[])[] {
  const sprite = TILE_SPRITES[species.id]

  if (sprite === undefined) return []

  const palette = isPrismatic ? sprite.palette.map(color => rotateHue(color, 150)) : sprite.palette
  const colorAt = (x: number, y: number): string | null => {
    const glyph = sprite.rows[y]?.[x] ?? '.'

    if (glyph === '.') return null

    return palette[INDEX_CHARS.indexOf(glyph)] ?? null
  }
  const rows: SpriteRun[][] = []

  for (let y = 0; y + 1 < sprite.rows.length; y += 2) {
    const runs: SpriteRun[] = []

    for (let x = 0; x < 16; x += 1) {
      const top = colorAt(x, y)
      const bottom = colorAt(x, y + 1)
      let run: SpriteRun

      if (top !== null && bottom !== null) {
        run = top === bottom ? { text: '█', color: top } : { text: '▀', color: top, backgroundColor: bottom }
      } else if (top !== null) {
        run = { text: '▀', color: top }
      } else if (bottom !== null) {
        run = { text: '▄', color: bottom }
      } else {
        run = { text: ' ' }
      }

      const last = runs[runs.length - 1]

      if (last !== undefined && last.color === run.color && last.backgroundColor === run.backgroundColor) {
        last.text += run.text
      } else {
        runs.push(run)
      }
    }

    while (runs.length > 0 && (runs[runs.length - 1]?.text.trim() ?? '') === '') runs.pop()
    rows.push(runs)
  }

  return rows
}

const SHADES = ['@', '%', '#', '+', '.']

function luminanceOf(hex: string): number {
  const red = Number.parseInt(hex.slice(1, 3), 16) / 255
  const green = Number.parseInt(hex.slice(3, 5), 16) / 255
  const blue = Number.parseInt(hex.slice(5, 7), 16) / 255

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/**
 * An eight-row shaded portrait for surfaces that cannot draw color, such as the
 * share card. Two pixel rows share one text cell, and shades are normalized per
 * sprite so a flat tile still shows its shape. All glyphs are width-safe ASCII.
 */
export function spriteShade(species: Species): readonly string[] {
  const sprite = TILE_SPRITES[species.id]

  if (sprite === undefined) return []

  const luminances = sprite.palette.map(luminanceOf)
  const low = Math.min(...luminances)
  const high = Math.max(...luminances)
  const span = high - low === 0 ? 1 : high - low
  const rows: string[] = []

  for (let y = 0; y < sprite.rows.length; y += 2) {
    let line = ''

    for (let x = 0; x < 16; x += 1) {
      const values: number[] = []

      for (const pixelRow of [y, y + 1]) {
        const glyph = sprite.rows[pixelRow]?.[x] ?? '.'
        const index = INDEX_CHARS.indexOf(glyph)

        if (index < 0) continue

        values.push(luminances[index] ?? high)
      }

      if (values.length === 0) {
        line += ' '
        continue
      }

      const average = values.reduce((sum, value) => sum + value, 0) / values.length
      const shade = Math.round((1 - (average - low) / span) * (SHADES.length - 1))

      line += SHADES[Math.max(0, Math.min(SHADES.length - 1, shade))] ?? '.'
    }

    rows.push(line)
  }

  while (rows.length > 0 && (rows[0]?.trim() ?? '') === '') rows.shift()
  while (rows.length > 0 && (rows[rows.length - 1]?.trim() ?? '') === '') rows.pop()

  return rows
}
