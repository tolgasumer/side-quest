import type { Boss } from './types'

export const ELITE_EVERY = 5

const NAMES = [
  'The Hollow Clerk',
  'The Merge Hydra',
  'The Silent Linter',
  'The Red Build',
  'The Flaky Test',
  'The Lockfile Gremlin',
  'The Broken Pipeline',
  'The Forgotten Branch',
  'The Nightly Cron',
  'The Cache Wraith',
  'The Stale Ticket',
  'The Copy-Paste Ooze',
  'The Midnight Deploy',
  'The Phantom Diff',
  'The Unmerged Tower',
  'The Null Pointer',
  'The Long Comment',
  'The Orphaned Asset',
  'The Winding Refactor',
  'The Last Commit',
] as const

export function bossHpOf(depth: number, elite: boolean): number {
  const base = 18 + depth * 6

  return elite ? Math.round(base * 1.35) : base
}

export function bossOf(depth: number): Boss {
  const safeDepth = Math.max(1, Math.floor(depth))
  const elite = safeDepth % ELITE_EVERY === 0
  const maxHp = bossHpOf(safeDepth, elite)
  const name = NAMES[(safeDepth - 1) % NAMES.length] ?? 'The Unknown Boss'

  return { name, depth: safeDepth, hp: maxHp, maxHp, elite }
}

export function bossNameOf(depth: number): string {
  const safeDepth = Math.max(1, Math.floor(depth))

  return NAMES[(safeDepth - 1) % NAMES.length] ?? 'The Unknown Boss'
}
