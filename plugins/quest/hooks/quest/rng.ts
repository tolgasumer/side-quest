/** FNV-1a, 32 bit. Stable across runs and sessions, so a replay of the same event rolls the same drop. */
export function hashOf(text: string): number {
  let hash = 0x811c9dc5

  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }

  return hash >>> 0
}

/** A number in [0, 1) from a seed string. */
export function rollOf(seed: string): number {
  let state = hashOf(seed) || 1
  state ^= state << 13
  state >>>= 0
  state ^= state >>> 17
  state ^= state << 5
  state >>>= 0

  return state / 0x100000000
}

/** One element of a list, chosen by seed. An empty list returns null. */
export function pickOf<T>(list: readonly T[], seed: string): T | null {
  if (list.length === 0) return null

  return list[hashOf(seed) % list.length] ?? null
}
