import type { PluginOptions } from 'claude-code'

export type PanelMode = 'auto' | 'command' | 'off'
export type GlyphMode = 'emoji' | 'ascii'

export type Options = {
  heroName: string
  panel: PanelMode
  glyphs: GlyphMode
  testPattern: string
  nightStart: number
  nightEnd: number
  bashSignals: boolean
}

const isOneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback

const textOf = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback

/** `22-5` means 22:00 to 04:59. An unreadable range falls back to the default. */
export function hoursOf(value: string): { start: number; end: number } {
  const matched = /^(\d{1,2})\s*-\s*(\d{1,2})$/.exec(value.trim())

  if (matched === null) return { start: 22, end: 5 }

  const start = Number(matched[1])
  const end = Number(matched[2])

  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > 23 || end < 0 || end > 23) {
    return { start: 22, end: 5 }
  }

  return { start, end }
}

export function optionsOf(raw: PluginOptions): Options {
  const night = hoursOf(textOf(raw.nightHours, '22-5'))

  return {
    heroName: textOf(raw.heroName, 'Wanderer'),
    panel: isOneOf<PanelMode>(raw.panel, ['auto', 'command', 'off'], 'command'),
    glyphs: isOneOf<GlyphMode>(raw.glyphs, ['emoji', 'ascii'], 'emoji'),
    testPattern: typeof raw.testPattern === 'string' ? raw.testPattern : '',
    nightStart: night.start,
    nightEnd: night.end,
    bashSignals: raw.bashSignals !== false,
  }
}

export function isNightHour(hour: number, options: Options): boolean {
  const { nightStart, nightEnd } = options

  if (nightStart === nightEnd) return true
  if (nightStart < nightEnd) return hour >= nightStart && hour < nightEnd

  return hour >= nightStart || hour < nightEnd
}
