import { spinOutcomesOf, type SpinOddsCharm } from './battle'
import { FIGHT_ROLL_CAP } from './boss'

export type WinChanceInput = {
  /** Boss HP left when the fight starts. */
  hp: number
  /** Attack power of one normal hit. */
  power: number
  /** Counted spins allowed before the boss escapes. */
  limit: number
  /** Counted spins already used in this fight, usually 0. */
  counted?: number
  charm: SpinOddsCharm | null
  /** Warm-up fights cannot escape; only the hard roll cap ends them. */
  ignoreEscape?: boolean
}

/**
 * Exact chance to defeat the boss within its counted-spin limit and the hard
 * roll cap. It uses the same outcome table as the average-spin preview, so
 * Guard, Lucky, Wild, Fetch, Tease, Jingle, Giant, Mark, Fury and the hit
 * chance all shape the number the same way they shape a real fight.
 *
 * Damage is always attack power times a whole-number multiplier, so the state
 * only needs the hits of power still needed, the counted spins used and the
 * spins left.
 */
export function winChanceOf(input: WinChanceInput): number {
  const power = Math.max(1, Math.round(input.power))
  const units = Math.ceil(Math.max(0, input.hp) / power)

  if (units <= 0) return 1

  const outcomes = spinOutcomesOf(input.charm)
  const topMultiplier = outcomes.reduce((top, outcome) => Math.max(top, outcome.multiplier), 0)

  if (topMultiplier <= 0) return 0
  if (units > topMultiplier * FIGHT_ROLL_CAP) return 0

  const ignoreEscape = input.ignoreEscape === true
  const limit = ignoreEscape ? 1 : Math.min(FIGHT_ROLL_CAP, Math.max(1, Math.floor(input.limit)))
  const startCounted = ignoreEscape ? 0 : Math.min(limit - 1, Math.max(0, Math.floor(input.counted ?? 0)))
  const width = units + 1

  // prev[counted][left] is the win chance with `left` power units still needed.
  let prev = Array.from({ length: limit }, () => new Float64Array(width))

  for (let counted = 0; counted < limit; counted += 1) prev[counted]![0] = 1

  for (let spinsLeft = 1; spinsLeft <= FIGHT_ROLL_CAP; spinsLeft += 1) {
    const next = Array.from({ length: limit }, () => new Float64Array(width))

    for (let counted = 0; counted < limit; counted += 1) {
      const row = next[counted]!
      row[0] = 1

      for (let remaining = 1; remaining <= units; remaining += 1) {
        let chance = 0

        for (const outcome of outcomes) {
          const after = remaining - outcome.multiplier

          if (after <= 0) {
            chance += outcome.probability
            continue
          }

          if (!ignoreEscape && outcome.counted && counted + 1 >= limit) continue

          const nextCounted = ignoreEscape ? 0 : outcome.counted ? counted + 1 : counted
          chance += outcome.probability * prev[nextCounted]![after]!
        }

        row[remaining] = chance
      }
    }

    prev = next
  }

  return prev[startCounted]![units] ?? 0
}
