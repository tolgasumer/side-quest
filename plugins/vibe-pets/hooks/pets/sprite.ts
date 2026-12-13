import type { Body, Species, Stage } from './types'
import { hashOf } from './rng'
import { TILE_SPRITES } from './tile_sprites'

/** Five-row abstract shapes, pure ASCII. No creature is traced from another game. */
const TEMPLATES: Record<Body, readonly string[]> = {
  blob: [
    '  .---.  ',
    '  | {eye} |  ',
    ' .+---+. ',
    ' |  {accent}  | ',
    ' +-----+ ',
  ],
  quad: [
    '  .-. .-.  ',
    '  | {eye} {eye} |  ',
    '  +-+-+-+  ',
    '    |{accent}|    ',
    '   +-+-+   ',
  ],
  bird: [
    '    .-.    ',
    '   .+| {eye}|   ',
    '   |+-+ |   ',
    '   +-+ |   ',
    '     {accent}     ',
  ],
  serpent: [
    '    .--.    ',
    '   .+| {eye}|   ',
    '   |+--+   ',
    '   +-+     ',
    '     +-{accent}   ',
  ],
  shard: [
    '    /\\    ',
    '   / {eye}\\   ',
    '  /  {accent} \\  ',
    '  \\    /  ',
    '   \\/   ',
  ],
  moth: [
    '  /\\   /\\  ',
    ' /  \\ /  \\ ',
    ' \\ {eye} \\/ {eye} / ',
    '  \\  {accent}  /  ',
    '   \\/\\/\\/   ',
  ],
}

const EYES: readonly string[] = ['o', 'O', '0', '@', '*']
const ACCENTS: readonly string[] = ['*', '+', '#', '%', '~', '^', 'x']

/**
 * A pet's five-line sprite. The seed varies the eye and the carried accent;
 * grown pets carry a steadier mark, and radiant pets are starred.
 */
export function spriteLines(species: Species, genomeSeed: string, stage: Stage): readonly string[] {
  const hash = hashOf(`${species.id}:${genomeSeed}`)
  const eye = EYES[hash % EYES.length] ?? 'o'
  const accent = stage === 3 ? '*' : stage === 2 ? '+' : (ACCENTS[(hash >>> 8) % ACCENTS.length] ?? '*')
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
 * bottom pixel as its background. A grown pet is hue-rotated a little; a radiant pet
 * is hue-rotated further, so the stage reads at a glance. The share card uses
 * `spriteStamp`; ASCII mode keeps `spriteLines`.
 */
export function spriteRuns(species: Species, stage: Stage): readonly (readonly SpriteRun[])[] {
  const sprite = TILE_SPRITES[species.id]

  if (sprite === undefined) return []

  const palette =
    stage === 3
      ? sprite.palette.map(color => rotateHue(color, 150))
      : stage === 2
        ? sprite.palette.map(color => rotateHue(color, 60))
        : sprite.palette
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

/**
 * An eight-row, sixteen-column silhouette for the share card. Two pixel rows
 * share one text cell and either opaque pixel fills it, so the shape survives a
 * paste without color. Trimmed top and bottom; all glyphs are width-safe ASCII.
 */
export function spriteStamp(species: Species): readonly string[] {
  const sprite = TILE_SPRITES[species.id]

  if (sprite === undefined) return []

  const rows: string[] = []

  for (let y = 0; y + 1 < sprite.rows.length; y += 2) {
    let line = ''

    for (let x = 0; x < 16; x += 1) {
      const top = sprite.rows[y]?.[x] ?? '.'
      const bottom = sprite.rows[y + 1]?.[x] ?? '.'

      line += top !== '.' || bottom !== '.' ? '#' : ' '
    }

    rows.push(line)
  }

  while (rows.length > 0 && (rows[0]?.trim() ?? '') === '') rows.shift()
  while (rows.length > 0 && (rows[rows.length - 1]?.trim() ?? '') === '') rows.pop()

  return rows
}
