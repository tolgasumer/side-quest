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
  kind: 'form' | 'triple' | 'jackpot' | 'warm-up' | 'medal'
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

export type FightJackpots = {
  count: number
  /** Highest power multiplier among the jackpot spins: 4 or 5. */
  top: number
}

/** Jackpot spins: triples that paid at least 4x power (Jingle or Giant). */
export function fightJackpotsOf(strike: Pick<FightLike, 'rounds' | 'reels'>): FightJackpots {
  let count = 0
  let top = 0

  for (const round of strike.rounds) {
    if (!isTriple(round.reels)) continue

    const note = round.note ?? ''
    const jingle = note.includes('triple x4')
    const giant = note.includes('triple +1x')

    if (!jingle && !giant) continue

    count += 1
    top = Math.max(top, jingle && giant ? 5 : 4)
  }

  return { count, top }
}

/** Secondary cues shown beside the win or escape banner, never instead of it. */
export function fightHighlightsOf(
  strike: Pick<FightLike, 'rounds' | 'reels' | 'evolved' | 'form' | 'medals' | 'warmUp' | 'killed'>,
): FightHighlight[] {
  const highlights: FightHighlight[] = []

  if (strike.warmUp && strike.killed) highlights.push({ kind: 'warm-up', text: 'WARM-UP CLEAR' })

  if (strike.evolved && strike.form !== null) {
    highlights.push({ kind: 'form', text: `NEW FORM · ${strike.form.toUpperCase()}` })
  }

  const jackpots = fightJackpotsOf(strike)

  if (jackpots.count > 0) {
    const power = `${jackpots.top}x POWER`

    highlights.push({
      kind: 'jackpot',
      text: jackpots.count > 1
        ? `✦ JACKPOT! ${power} · ${jackpots.count} JACKPOTS ✦`
        : `✦ JACKPOT! ${power} ✦`,
    })
  } else {
    const triples = fightTripleCountOf(strike)

    if (triples > 0) {
      highlights.push({ kind: 'triple', text: triples > 1 ? `✦✦✦ TRIPLE! ×${triples} ✦✦✦` : '✦✦✦ TRIPLE! ✦✦✦' })
    }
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
  /** True for a triple that paid at least 4x power (Jingle or Giant). */
  jackpot: boolean
  /** Short labels for the charm and boon rules that fired on this spin. */
  triggers: string[]
  /** True when the spin counted toward the boss's escape limit. */
  counted: boolean
  /** Counted spins left after this spin. */
  spinsLeft: number
  /** True when this counted spin was the last one allowed before escape. */
  final: boolean
  /** Boss HP left after this spin and its full bar. */
  hp: number
  hpMax: number
}

export type SpinHistoryStrike = Pick<FightLike, 'style' | 'rounds'> & {
  warmUp?: boolean
  spinLimit?: number
  bossMaxHp?: number
}

const TRIGGER_LABELS: readonly (readonly [string, string])[] = [
  ['first reel hit', 'WILD locked'],
  ['one miss rerolled', 'TEASE saved a reel'],
  ['miss rerolled', 'FETCH reroll'],
  ['single hit x2', 'MARK ×2'],
  ['triple x4', 'JINGLE ×4'],
  ['triple +1x', 'GIANT +1x'],
  ['two hits x3', 'FURY ×3'],
  ["miss didn't count", "GUARD didn't count"],
  ['+1 spin', 'LUCKY +1 spin'],
  ['+2 XP', 'SNACK +2 XP'],
]

/** Short rule labels for the notes a spin carries, in the order they fired. */
export function triggerLabelsOf(note: string | null): string[] {
  if (note === null || note.trim() === '') return []

  const labels: string[] = []

  for (const part of note.split(' · ')) {
    const text = part.trim()

    if (text === '') continue

    const match = TRIGGER_LABELS.find(([needle]) => text.includes(needle))

    if (match !== undefined && !labels.includes(match[1])) labels.push(match[1])
  }

  return labels
}

function spinCountedOf(note: string | null): boolean {
  const text = note ?? ''

  return !text.includes("miss didn't count") && !text.includes('+1 spin')
}

/** Every spin of the last fight: reels, result, triggers and escape clock. */
export function spinHistoryOf(strike: SpinHistoryStrike, ascii = false): SpinHistoryLine[] {
  const limit = strike.spinLimit
  let countedSoFar = 0

  return strike.rounds.map((round, index) => {
    const triggers = triggerLabelsOf(round.note)
    const triple = isTriple(round.reels)
    const counted = spinCountedOf(round.note)

    if (counted) countedSoFar += 1

    const spinsLeft = limit === undefined ? 0 : Math.max(0, limit - countedSoFar)
    const final = strike.warmUp !== true && limit !== undefined && counted && spinsLeft === 0

    return {
      spin: index + 1,
      frame: reelFrame(strike.style, round.reels, ascii),
      hit: round.reels.some(Boolean),
      damage: round.damage,
      triple,
      jackpot: triple && (triggers.includes('JINGLE ×4') || triggers.includes('GIANT +1x')),
      triggers,
      counted,
      spinsLeft,
      final,
      hp: round.hp,
      hpMax: strike.bossMaxHp ?? Math.max(1, round.hp),
    }
  })
}

/** One terminal row for a spin: number, reels, result, triggers and FINAL SPIN. */
export function spinHistoryLineTextOf(line: SpinHistoryLine): string {
  const parts = [line.hit ? `HIT ${line.damage}` : 'MISS']

  if (line.triple) parts.push('TRIPLE')
  if (line.jackpot) parts.push('JACKPOT')
  for (const trigger of line.triggers) parts.push(trigger)
  if (line.final) parts.push('FINAL SPIN')

  return `  ${line.spin}. ${line.frame}  ${parts.join(' · ')}`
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
