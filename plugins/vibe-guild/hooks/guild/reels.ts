import type { ClassName } from './types'

const REEL_MARKS: Record<ClassName, { emoji: string; ascii: string }> = {
  Warrior: { emoji: '⚔', ascii: 'W' },
  Rogue: { emoji: '🗡', ascii: 'R' },
  Mage: { emoji: '✦', ascii: 'M' },
}

const BLANK = { emoji: '·', ascii: '.' } as const

/** A compact three-reel strip: class marks for hits, dots for misses. */
export function reelText(className: ClassName, reels: readonly boolean[], ascii = false): string {
  const mark = REEL_MARKS[className][ascii ? 'ascii' : 'emoji']
  const blank = BLANK[ascii ? 'ascii' : 'emoji']

  return reels.map(hit => (hit ? mark : blank)).join('')
}
