export type Rank = {
  name: string
  level: number
  /** The hatch count where this rank began. */
  at: number
  nextName: string | null
  nextAt: number | null
  toNext: number | null
}

const LADDER = [
  { at: 0, name: 'New Keeper' },
  { at: 10, name: 'Field Keeper' },
  { at: 25, name: 'Naturalist' },
  { at: 50, name: 'Menagerie Keeper' },
  { at: 100, name: 'Vibe Legend' },
] as const

/** Keeper identity: one level per hatch (starting at 1) and names at the thresholds. */
export function rankOf(hatches: number): Rank {
  const count = Math.max(0, Math.floor(Number.isFinite(hatches) ? hatches : 0))
  const level = Math.max(1, Math.min(100, count))
  let current: (typeof LADDER)[number] = LADDER[0]

  for (const step of LADDER) {
    if (count >= step.at) current = step
  }

  const next = LADDER.find(step => step.at > count) ?? null

  return {
    name: current.name,
    level,
    at: current.at,
    nextName: next?.name ?? null,
    nextAt: next?.at ?? null,
    toNext: next === null ? null : next.at - count,
  }
}
