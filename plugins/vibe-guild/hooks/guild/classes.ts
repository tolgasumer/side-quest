import type { Action, ActionKind, ClassName } from './types'

/** The familiar three. The triangle is the whole combat rule. */
export const CLASS_ORDER: readonly ClassName[] = ['Warrior', 'Rogue', 'Mage']

export const CLASS_STATS: Record<ClassName, string> = {
  Warrior: 'STR',
  Rogue: 'AGI',
  Mage: 'INT',
}

export const CLASS_MOVES: Record<ClassName, string> = {
  Warrior: 'Cleave',
  Rogue: 'Backstab',
  Mage: 'Arcane',
}

/** Warrior beats Rogue, Rogue beats Mage, Mage beats Warrior. */
export function beats(attacker: ClassName, defender: ClassName): boolean {
  if (attacker === 'Warrior') return defender === 'Rogue'
  if (attacker === 'Rogue') return defender === 'Mage'

  return defender === 'Warrior'
}

/** The class a single deed trains. Reads and failed commands train nothing. */
export function classOfAction(kind: ActionKind): ClassName | null {
  if (kind === 'commit' || kind === 'delete') return 'Warrior'
  if (kind === 'test-green') return 'Rogue'
  if (kind === 'edit') return 'Mage'

  return null
}

/**
 * The turn's lean: the class the work mostly trained. Ties go to the most recent
 * earning action, so the band reflects what just happened.
 */
export function leanOf(actions: readonly Action[]): ClassName | null {
  const counts: Record<ClassName, number> = { Warrior: 0, Rogue: 0, Mage: 0 }
  let last: ClassName | null = null

  for (const action of actions) {
    const className = classOfAction(action.kind)

    if (className !== null) {
      counts[className] += 1
      last = className
    }
  }

  let best: ClassName | null = null
  let bestCount = 0

  for (const className of CLASS_ORDER) {
    if (counts[className] > bestCount) {
      best = className
      bestCount = counts[className]
    }
  }

  if (best === null) return null

  // A tie goes to the latest deed.
  if (last !== null && counts[last] === bestCount) return last

  return best
}
