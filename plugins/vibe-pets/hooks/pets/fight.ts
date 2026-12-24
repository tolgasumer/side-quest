import type { PetStage } from './pet'
import { isTriple, reelFrame } from './reels'
import type { CharmStyle, FightMedal, PetRecord } from './types'

/** The parts of a fight summary that the terminal surfaces, TUI and GUI all read. */
export type FightRoundLike = {
  damage: number
  reels: readonly boolean[]
  note: string | null
  hp: number
}

export type FightLike = {
  damage: number
  reels: readonly boolean[]
  style: CharmStyle | null
  note: string | null
  xp: number
  leveled: boolean
  evolved: boolean
  form: PetStage | null
  killed: boolean
  escaped: boolean
  rolls: number
  rounds: readonly FightRoundLike[]
  medals: readonly FightMedal[]
  warmUp: boolean
}

/** A short extra cue a fight earned on top of its win or escape banner. */
export type FightHighlight = {
  kind: 'form' | 'triple' | 'warm-up' | 'medal'
  text: string
}

const MEDAL_TEXT: Record<FightMedal, string> = {
  clutch: 'CLUTCH',
  flawless: 'FLAWLESS',
  'one-spin': 'ONE-SPIN KO',
  'triple-threat': 'TRIPLE THREAT',
  overkill: 'OVERKILL',
}

export function fightMedalTextOf(medal: FightMedal): string {
  return MEDAL_TEXT[medal] ?? medal.toUpperCase()
}

/** Notes for a list of rounds, deduped in first-seen order. */
export function roundNotesTextOf(rounds: readonly Pick<FightRoundLike, 'note'>[]): string | null {
  const counts = new Map<string, number>()

  for (const round of rounds) {
    const note = round.note?.trim() ?? ''

    if (note === '') continue

    counts.set(note, (counts.get(note) ?? 0) + 1)
  }

  if (counts.size === 0) return null

  return [...counts.entries()]
    .map(([note, count]) => (count > 1 ? `${note} ×${count}` : note))
    .join(' · ')
}

export function fightNotesOf(strike: Pick<FightLike, 'note' | 'rounds'>): string | null {
  if (strike.rounds.length > 0) return roundNotesTextOf(strike.rounds)

  return strike.note
}

export function fightSpinsOf(strike: Pick<FightLike, 'rolls' | 'rounds'>): number {
  return strike.rounds.length > 0 ? strike.rounds.length : strike.rolls
}

/** The compact fight readout: "4 spins · 36 dmg". */
export function fightSummaryOf(strike: Pick<FightLike, 'rolls' | 'rounds' | 'damage'>): string {
  const spins = fightSpinsOf(strike)

  return `${spins} spin${spins === 1 ? '' : 's'} · ${strike.damage} dmg`
}

export function fightTripleCountOf(strike: Pick<FightLike, 'rounds' | 'reels'>): number {
  if (strike.rounds.length > 0) return strike.rounds.filter(round => isTriple(round.reels)).length

  return isTriple(strike.reels) ? 1 : 0
}

/** Secondary cues shown beside the win or escape banner, never instead of it. */
export function fightHighlightsOf(
  strike: Pick<FightLike, 'rounds' | 'evolved' | 'form' | 'reels' | 'medals' | 'warmUp' | 'killed'>,
): FightHighlight[] {
  const highlights: FightHighlight[] = []

  if (strike.warmUp && strike.killed) highlights.push({ kind: 'warm-up', text: 'WARM-UP CLEAR' })

  if (strike.evolved && strike.form !== null) {
    highlights.push({ kind: 'form', text: `NEW FORM · ${strike.form.toUpperCase()}` })
  }

  const triples = fightTripleCountOf(strike)

  if (triples > 0) {
    highlights.push({ kind: 'triple', text: triples > 1 ? `✦✦✦ TRIPLE! ×${triples} ✦✦✦` : '✦✦✦ TRIPLE! ✦✦✦' })
  }

  for (const medal of strike.medals) {
    highlights.push({ kind: 'medal', text: fightMedalTextOf(medal) })
  }

  return highlights
}

/** One reel strip, with the slot mark in emoji mode. */
export function reelStripTextOf(style: CharmStyle | null, reels: readonly boolean[], ascii: boolean): string {
  const frame = reelFrame(style, reels, ascii)

  return ascii ? frame : `🎰${frame}`
}

/** The final spin's reel strip, with the slot mark in emoji mode. */
export function fightReelStripOf(strike: Pick<FightLike, 'style' | 'reels' | 'rounds'>, ascii: boolean): string {
  return reelStripTextOf(strike.style, strike.rounds.at(-1)?.reels ?? strike.reels, ascii)
}

export type SpinHistoryLine = {
  spin: number
  frame: string
  hit: boolean
  damage: number
  triple: boolean
}

/** Every spin of the last fight, for slot-window panes and terminal readers. */
export function spinHistoryOf(
  strike: Pick<FightLike, 'style' | 'rounds'>,
  ascii = false,
): SpinHistoryLine[] {
  return strike.rounds.map((round, index) => ({
    spin: index + 1,
    frame: reelFrame(strike.style, round.reels, ascii),
    hit: round.reels.some(Boolean),
    damage: round.damage,
    triple: isTriple(round.reels),
  }))
}

/** A visible win streak cue, or null until two wins in a row. */
export function streakTextOf(record: Pick<PetRecord, 'streak'>): string | null {
  return record.streak >= 2 ? `WIN STREAK ×${record.streak}` : null
}

/**
 * One terminal-friendly line for the whole fight: spins, total damage, final
 * reels, highlights, XP, level-up, medals and charm notes. The GUI builds the
 * same parts with separate spans so it can color and animate them.
 */
export function fightLineTextOf(
  strike: FightLike,
  options: { ascii: boolean; level: number; prefix?: string },
): string {
  const parts: string[] = [fightSummaryOf(strike), `last ${fightReelStripOf(strike, options.ascii)}`]

  for (const highlight of fightHighlightsOf(strike)) parts.push(highlight.text)

  parts.push(`+${strike.xp} XP`)

  if (strike.leveled) parts.push(`LEVEL UP · Lv.${options.level}`)

  const notes = fightNotesOf(strike)

  if (notes !== null) parts.push(notes)

  return `${options.prefix ?? ''}${parts.join(' · ')}`
}
