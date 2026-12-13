import { HATCH_COST } from './constants'
import type { Options } from './settings'

const isWideCode = (code: number): boolean =>
  (code >= 0x1100 && code <= 0x115f) ||
  (code >= 0x2e80 && code <= 0xa4cf) ||
  (code >= 0xac00 && code <= 0xd7a3) ||
  (code >= 0xf900 && code <= 0xfaff) ||
  (code >= 0xfe30 && code <= 0xfe6f) ||
  (code >= 0xff00 && code <= 0xff60) ||
  (code >= 0xffe0 && code <= 0xffe6) ||
  (code >= 0x2600 && code <= 0x27bf) ||
  (code >= 0x1f000 && code <= 0x1faff)

const isJoinCode = (code: number): boolean => code === 0xfe0f || code === 0x200d || (code >= 0x0300 && code <= 0x036f)

/** Terminal cells a string takes. An emoji is two, an accent or a variation selector none. */
export function cellsOf(text: string): number {
  let width = 0

  for (const glyph of text) {
    const code = glyph.codePointAt(0) ?? 0

    if (isJoinCode(code)) continue

    width += isWideCode(code) ? 2 : 1
  }

  return width
}

/** Cuts to `width` cells, ending in an ellipsis when it had to. */
export function clip(text: string, width: number): string {
  if (width <= 0) return ''
  if (cellsOf(text) <= width) return text

  let kept = ''
  let used = 0

  for (const glyph of text) {
    const code = glyph.codePointAt(0) ?? 0
    const size = isJoinCode(code) ? 0 : isWideCode(code) ? 2 : 1

    if (used + size > width - 1) break

    kept += glyph
    used += size
  }

  return `${kept}…`
}

/** Pads to `width` cells. A string already wider is cut. */
export function fit(text: string, width: number): string {
  const clipped = clip(text, width)

  return clipped + ' '.repeat(Math.max(0, width - cellsOf(clipped)))
}

export function commaOf(value: number): string {
  return String(Math.max(0, Math.floor(value))).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function agoOf(from: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - from) / 1000))

  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`

  return `${Math.floor(seconds / 3600)}h`
}

/** A filled bar of `width` cells, as the glyph set allows. */
export function barOf(fraction: number, width: number, glyphs: Options['glyphs']): string {
  const size = Math.max(4, width)
  const safe = Number.isFinite(fraction) ? Math.min(1, Math.max(0, fraction)) : 0
  const filled = Math.round(safe * size)

  if (glyphs === 'ascii') return `${'='.repeat(filled)}${'-'.repeat(size - filled)}`

  return `${'█'.repeat(filled)}${'░'.repeat(size - filled)}`
}

/**
 * The egg's own bar. It gains a crack or two as the last points land, so the
 * build-up is visible without adding another meter. The share card keeps the
 * plain bar so a paste stays clean.
 */
export function eggBarOf(progress: number, width: number, glyphs: Options['glyphs']): string {
  const size = Math.max(4, width)
  const safe = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress / HATCH_COST)) : 0
  const bar = barOf(safe, size, glyphs)

  if (progress < HATCH_COST - 3) return bar

  const filled = Math.round(safe * size)
  const crack = glyphs === 'ascii' ? '\\' : '╲'
  const cracks = progress >= HATCH_COST - 1 ? 2 : 1
  const cells = [...bar]

  for (let index = 0; index < cracks; index += 1) {
    const at = filled - 1 - index * 2

    if (at >= 0 && at < cells.length) cells[at] = crack
  }

  return cells.join('')
}

/** Filled and empty stars, in whichever glyph set the terminal can draw. */
export function starsOf(stars: number, glyphs: Options['glyphs']): string {
  const filled = Math.min(3, Math.max(0, Math.floor(stars)))
  const full = glyphs === 'ascii' ? '*' : '★'
  const empty = glyphs === 'ascii' ? '-' : '☆'

  return `${full.repeat(filled)}${empty.repeat(3 - filled)}`
}

/**
 * What the egg is doing, when there is something worth saying. Silence in the
 * middle of an egg; a short line near the end so the hatch has a build-up.
 */
export function eggTellOf(progress: number): string | null {
  if (progress >= HATCH_COST) return null
  if (progress === 0) return 'edit to fill'
  if (progress >= HATCH_COST - 1) return 'one to go'
  if (progress >= HATCH_COST - 2) return 'wobbling'
  if (progress >= HATCH_COST - 3) return 'warm'

  return null
}
