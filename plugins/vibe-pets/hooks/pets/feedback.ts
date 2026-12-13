import { pointsOf } from './engine'
import type { ActionKind } from './types'

export type Feedback = { label: string; kind: ActionKind; points: number }

/** The short "+3 test" line a band flashes after an earning action. */
export function feedbackOf(kind: ActionKind): Feedback | null {
  const points = pointsOf(kind)

  if (points <= 0) return null

  const word = kind === 'test-green' ? 'test' : kind === 'delete' ? 'delete' : kind

  return { label: `+${points} ${word}`, kind, points }
}
