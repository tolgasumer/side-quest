import type { CharmStyle } from './types'

const MARKS: Record<CharmStyle, { emoji: string; ascii: string }> = {
  heavy: { emoji: '⚔', ascii: 'H' },
  precise: { emoji: '🗡', ascii: 'P' },
  wild: { emoji: '✦', ascii: 'W' },
}

const PLAIN = { emoji: '✦', ascii: '*' } as const
const BLANK = { emoji: '·', ascii: '.' } as const

/** Three hits: each hit is a full strike, so a triple is a jackpot. */
export function isTriple(reels: readonly boolean[]): boolean {
  return reels.length === 3 && reels.every(Boolean)
}

/** The one-line hit readout: MISS for a blank roll, otherwise the damage. */
export function hitTextOf(reels: readonly boolean[], damage: number): string {
  return reels.some(Boolean) ? `HIT ${damage}` : 'MISS'
}

function markOf(style: CharmStyle | null, ascii: boolean): string {
  return style === null ? PLAIN[ascii ? 'ascii' : 'emoji'] : MARKS[style][ascii ? 'ascii' : 'emoji']
}

/** The single hit mark for a reel tile. */
export function reelMarkOf(style: CharmStyle | null, ascii = false): string {
  return markOf(style, ascii)
}

/** The single miss mark for a reel tile. */
export function reelBlankOf(ascii = false): string {
  return BLANK[ascii ? 'ascii' : 'emoji']
}

/** A compact three-reel strip: the skin's mark for hits, dots for misses. */
export function reelText(style: CharmStyle | null, reels: readonly boolean[], ascii = false): string {
  const mark = markOf(style, ascii)
  const blank = BLANK[ascii ? 'ascii' : 'emoji']

  return reels.map(hit => (hit ? mark : blank)).join('')
}

/** The same reels in one window; the skin only changes the hit mark. */
export function reelFrame(style: CharmStyle | null, reels: readonly boolean[], ascii = false): string {
  const mark = markOf(style, ascii)
  const blank = BLANK[ascii ? 'ascii' : 'emoji']
  const bar = ascii ? '|' : '│'

  return `[${reels.map(hit => (hit ? mark : blank)).join(bar)}]`
}
