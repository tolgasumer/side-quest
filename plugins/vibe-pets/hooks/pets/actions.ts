import type { Options } from './settings'
import type { Action, ToolEvent } from './types'

const WRITE_TOOLS = new Set(['Edit', 'Write', 'MultiEdit', 'NotebookEdit'])

/** Commands that only look at the world. A test name in their arguments is not a test run. */
const READ_ONLY_COMMANDS = new Set([
  'cat',
  'cd',
  'date',
  'df',
  'dir',
  'du',
  'echo',
  'file',
  'find',
  'git',
  'grep',
  'head',
  'less',
  'ls',
  'man',
  'more',
  'printf',
  'pwd',
  'rg',
  'sort',
  'stat',
  'tail',
  'tree',
  'type',
  'uniq',
  'wc',
  'where',
  'which',
  'whoami',
])

/** Wrappers that stand before the command that actually runs. */
const WRAPPERS = new Set(['command', 'env', 'exec', 'nohup', 'sudo', 'time'])

/**
 * A test run must start the shell segment. This keeps `cat vitest.config.ts`,
 * `echo pytest` and a test name inside an argument from paying out.
 */
const TEST_COMMANDS: readonly RegExp[] = [
  // Package runners may put value flags before the script: npm --prefix dir test, yarn --cwd dir test, pnpm -C dir test.
  /^(?:npm|pnpm|yarn|bun)\s+(?:(?:--?\S+)(?:\s+(?!run(?:\s|$)|test(?::[A-Za-z0-9:_-]+)?(?:\s|$))(?:"[^"]*"|'[^']*'|[^\s-]\S*))?\s+)*(?:run\s+)?test(?::[A-Za-z0-9:_-]+)?(?:\s|$)/i,
  /^(?:npx|pnpx|bunx)\s+(?:(?:--?\S+)\s+)*(?:vitest|jest|mocha|ava|tap|playwright|cypress)(?:\s|$)/i,
  /^(?:python(?:3)?\s+-m\s+)?(?:vitest|jest|mocha|ava|tap|pytest|unittest|tox|phpunit|rspec|ctest|playwright|cypress)(?:\s|$)/i,
  /^(?:bundle\s+exec\s+)?rspec(?:\s|$)/i,
  /^(?:go|cargo|dotnet|mix|deno|make)\s+test(?:\s|$)/i,
  /^(?:mvn|gradlew?|mise|nix)\b[^\n]*\b(?:test|verify|check|it)\b/i,
  /^(?:\.{0,2}[\\/])?(?:\S*[\\/])?(?:vitest|jest|mocha|ava|pytest|phpunit|rspec)(?:\s|$)/i,
  /^(?:\.{0,2}[\\/])?(?:\S*[\\/])?(?:gradlew|mvnw)(?:\s+(?:--?\S+))*\s+(?:test|check|verify|it)(?:\s|$)/i,
]

const COMMIT_COMMAND =
  /^git(?:\s+(?:(?:-C|-c|--git-dir|--work-tree|--namespace)\s+\S+|--no-pager|--paginate|-p|--no-optional-locks))*\s+commit(?:\s|$)/i

export function countLines(text: string): number {
  return text === '' ? 0 : text.split('\n').length
}

/** Lines an edit removes. A Write has no old text unless the hook read it first. */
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

/** Split a pipeline into the commands a shell would actually run. */
function segmentsOf(command: string): string[] {
  return command
    .split(/&&|\|\||[;|\n]/)
    .map(segment => segment.trim())
    .filter(segment => segment !== '')
}

/** Drop leading `NAME=value` assignments and wrappers, leaving the command itself. */
function commandOf(segment: string): string {
  let rest = segment.replace(/^(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)+/, '').trim()

  for (;;) {
    const word = (rest.split(/\s+/)[0] ?? '').toLowerCase()

    if (!WRAPPERS.has(word)) return rest

    rest = rest.slice(word.length).trim()
  }
}

function wordOf(segment: string): string {
  return (commandOf(segment).split(/\s+/)[0] ?? '').toLowerCase()
}

export function isTestCommand(command: string, extra: string): boolean {
  let extraPattern: RegExp | null = null

  if (extra !== '') {
    try {
      extraPattern = new RegExp(extra, 'i')
    } catch {
      // A pattern this build cannot compile narrows nothing; the built-in
      // test commands still count.
      extraPattern = null
    }
  }

  for (const segment of segmentsOf(command)) {
    if (READ_ONLY_COMMANDS.has(wordOf(segment))) continue

    const rest = commandOf(segment)

    if (TEST_COMMANDS.some(pattern => pattern.test(rest))) return true

    if (extraPattern?.test(rest) === true) return true
  }

  return false
}

export function isCommitCommand(command: string): boolean {
  return segmentsOf(command).some(segment => COMMIT_COMMAND.test(commandOf(segment)))
}

function isReadOnly(command: string): boolean {
  const segments = segmentsOf(command)

  return segments.length > 0 && segments.every(segment => READ_ONLY_COMMANDS.has(wordOf(segment)))
}

/**
 * What an action is worth, or null when it is worth nothing. Reading files never
 * pays, so the egg cannot be farmed by re-reading the same file.
 */
export function actionOf(event: ToolEvent, options: Options, seed: string): Action | null {
  const base = {
    tool: event.tool,
    lines: 0,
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

  if (isCommitCommand(event.command)) return { ...base, kind: 'commit' }
  if (isTestCommand(event.command, options.testPattern)) return { ...base, kind: 'test-green' }
  if (isReadOnly(event.command)) return null

  return { ...base, kind: 'bash' }
}
