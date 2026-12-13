export type PanelMode = 'auto' | 'command' | 'off'
export type GlyphMode = 'emoji' | 'ascii'

export type Options = {
  keeperName: string
  panel: PanelMode
  glyphs: GlyphMode
  testPattern: string
  bashSignals: boolean
}

const isOneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback

const textOf = (value: unknown, fallback: string): string =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback

export function optionsOf(raw: unknown): Options {
  const source = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {}

  return {
    keeperName: textOf(source.keeperName, 'Keeper'),
    panel: isOneOf<PanelMode>(source.panel, ['auto', 'command', 'off'], 'command'),
    glyphs: isOneOf<GlyphMode>(source.glyphs, ['emoji', 'ascii'], 'emoji'),
    testPattern: typeof source.testPattern === 'string' ? source.testPattern : '',
    bashSignals: source.bashSignals !== false,
  }
}
