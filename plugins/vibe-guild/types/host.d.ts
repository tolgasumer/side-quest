/**
 * The subset of the Claude Code plugin host that this plugin uses.
 *
 * A full checkout of Claude Code can generate richer declarations into
 * `.claude-plugin/types`. They are intentionally not required: the plugin must
 * typecheck from a clean checkout, and the game logic keeps its own types.
 */

declare module 'claude-code' {
  export type CommandSpec = any
  export type PaneOpenArgs = any
  export type PluginOptions = any
  export type RenderElement = any
  export type RenderSurface = string

  export interface ElementKit {
    Box: any
    Text: any
    Button: any
    [name: string]: any
  }

  export interface Elements {
    terminal: ElementKit
    [surface: string]: ElementKit
  }

  type Handler = (context: any, event: any, next: any) => any

  export interface Subscription {
    catch(handler: Handler): Subscription
  }

  export interface On {
    (event: string, handler: Handler): Subscription
    (event: string, filter: Record<string, unknown>, handler: Handler): Subscription
  }
}

declare module 'claude-code/testing' {
  export const test: (name: string, run: (context: any, on: import('claude-code').On) => unknown) => void
  export const expect: any
}

declare const h: any
declare const Fragment: any
