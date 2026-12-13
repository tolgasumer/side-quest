import type { CharmStyle } from './types'

const MARKS: Record<CharmStyle, { emoji: string; ascii: string }> = {
  heavy: { emoji: '⚔', ascii: 'H' },
  precise: { emoji: '🗡', ascii: 'P' },
  wild: { emoji: '✦', ascii: 'W' },
}

const PLAIN = { emoji: '✦', ascii: '*' } as const
const BLANK = { emoji: '·', ascii: '.' } as const

function markOf(style: CharmStyle | null, ascii: boolean): string {
  return style === null ? PLAIN[ascii ? 'ascii' : 'emoji'] : MARKS[style][ascii ? 'ascii' : 'emoji']
}

/** A compact three-reel strip: style marks for hits, dots for misses. */
export function reelText(style: CharmStyle | null, reels: readonly boolean[], ascii = false): string {
  const mark = markOf(style, ascii)
  const blank = BLANK[ascii ? 'ascii' : 'emoji']

  return reels.map(hit => (hit ? mark : blank)).join('')
}

/** The same reels in one window, so a hit reads as a slot result, not a letter. */
export function reelFrame(style: CharmStyle | null, reels: readonly boolean[], ascii = false): string {
  const mark = markOf(style, ascii)
  const blank = BLANK[ascii ? 'ascii' : 'emoji']
  const bar = ascii ? '|' : '│'

  return `[${reels.map(hit => (hit ? mark : blank)).join(bar)}]`
}
