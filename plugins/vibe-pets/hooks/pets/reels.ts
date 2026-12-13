import type { CharmStyle } from './types'

const MARKS: Record<CharmStyle, { emoji: string; ascii: string }> = {
  heavy: { emoji: '⚔', ascii: 'H' },
  precise: { emoji: '🗡', ascii: 'P' },
  wild: { emoji: '✦', ascii: 'W' },
}

const PLAIN = { emoji: '✦', ascii: '*' } as const
const BLANK = { emoji: '·', ascii: '.' } as const

/** A compact three-reel strip: style marks for hits, dots for misses. */
export function reelText(style: CharmStyle | null, reels: readonly boolean[], ascii = false): string {
  const mark = style === null ? PLAIN[ascii ? 'ascii' : 'emoji'] : MARKS[style][ascii ? 'ascii' : 'emoji']
  const blank = BLANK[ascii ? 'ascii' : 'emoji']

  return reels.map(hit => (hit ? mark : blank)).join('')
}
