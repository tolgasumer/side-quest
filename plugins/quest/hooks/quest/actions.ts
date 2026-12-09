import { isNightHour, type Options } from './settings'
import type { Action, ToolEvent } from './types'

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

const TEST_PATTERNS: readonly RegExp[] = [
  /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b/,
  /\bpytest\b/,
  /\bgo\s+test\b/,
  /\bcargo\s+test\b/,
  /\bvitest\b/,
  /\bjest\b/,
  /\bmake\s+test\b/,
  /\bctest\b/,
  /\bphpunit\b/,
  /\btox\b/,
  /\bdotnet\s+test\b/,
  /\bmix\s+test\b/,
  /\brspec\b/,
  /\bdeno\s+test\b/,
  /\bmvn\b[^\n]*\b(?:test|verify|check)\b/,
  /\bgradlew?\b[^\n]*\b(?:test|check|verify)\b/,
  /\b(?:mise|nix)\b[^\n]*\b(?:test|verify)\b/,
]

const COMMIT_PATTERN = /\bgit\s+commit\b/

export function countLines(text: string): number {
  return text === '' ? 0 : text.split('\n').length
}

/** Lines an edit removes. A Write has no old text, so it removes none. */
export function deletedLinesOf(event: ToolEvent): number {
  if (event.edits.length > 0) {
    let total = 0

    for (const edit of event.edits) {
      total += Math.max(0, countLines(edit.old ?? '') - countLines(edit.next ?? ''))
    }

    return total
  }

  return Math.max(0, countLines(event.oldText) - countLines(event.newText))
}

export function isTestCommand(command: string, extra: string): boolean {
  if (TEST_PATTERNS.some(pattern => pattern.test(command))) return true
  if (extra === '') return false

  try {
    return new RegExp(extra, 'i').test(command)
  } catch {
    return false
  }
}

/**
 * What an action is worth, or null when it is worth nothing.
 * Reading files never pays, so XP cannot be farmed by re-reading the same file.
 */
export function actionOf(event: ToolEvent, options: Options, seed: string): Action | null {
  const base = {
    tool: event.tool,
    lines: 0,
    isNight: isNightHour(new Date(event.at).getHours(), options),
    at: event.at,
    seed,
  }

  if (event.isError) {
    if (event.tool === 'Bash' && options.bashSignals && isTestCommand(event.command, options.testPattern)) {
      return { ...base, kind: 'test-red' }
    }

    return null
  }

  if (WRITE_TOOLS.has(event.tool)) {
    const lines = deletedLinesOf(event)

    return { ...base, kind: lines >= 100 ? 'delete' : 'edit', lines }
  }

  if (event.tool !== 'Bash' || !options.bashSignals) return null

  if (isTestCommand(event.command, options.testPattern)) return { ...base, kind: 'test-green' }
  if (COMMIT_PATTERN.test(event.command)) return { ...base, kind: 'commit' }

  return { ...base, kind: 'bash' }
}
