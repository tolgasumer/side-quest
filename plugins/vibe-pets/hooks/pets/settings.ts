import type { PluginOptions } from 'claude-code'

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

export function optionsOf(raw: PluginOptions): Options {
  return {
    keeperName: textOf(raw.keeperName, 'Keeper'),
    panel: isOneOf<PanelMode>(raw.panel, ['auto', 'command', 'off'], 'command'),
    glyphs: isOneOf<GlyphMode>(raw.glyphs, ['emoji', 'ascii'], 'emoji'),
    testPattern: typeof raw.testPattern === 'string' ? raw.testPattern : '',
    bashSignals: raw.bashSignals !== false,
  }
}
