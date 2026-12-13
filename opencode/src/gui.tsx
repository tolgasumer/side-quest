/** @jsxImportSource solid-js */
import { For, Show, createSignal } from 'solid-js'

import { Command, ComposerPill, Panel, Plugin } from '@opencode/plugin/gui'
import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'

import { speciesOf } from '../../plugins/vibe-pets/hooks/pets/catalog'
import { spriteRuns } from '../../plugins/vibe-pets/hooks/pets/sprite'
import { barOf, starsOf } from '../../plugins/vibe-pets/hooks/pets/text'
import type { Species } from '../../plugins/vibe-pets/hooks/pets/types'
import { VibePetsRpc, type PanelTab, type VibePetsCard, type VibePetsState } from './rpc'

type CallOptions = { location?: { directory: string } }

type PetsClient = {
  getState: (input: Record<string, never>, options?: CallOptions) => Promise<VibePetsState>
  card: (input: Record<string, never>, options?: CallOptions) => Promise<VibePetsCard>
  focus: (input: { speciesID: string }, options?: CallOptions) => Promise<unknown>
  events: {
    on: (name: string, handler: (event: { data?: Record<string, unknown> }) => void) => () => void
  }
}

const tabOf = (input: string | undefined): PanelTab => {
  const word = (input ?? '').trim().toLowerCase().split(/\s+/)[0]

  if (word === 'guide' || word === 'field') return 'guide'
  if (word === 'log' || word === 'deeds') return 'log'
  if (word === 'card') return 'card'

  return 'familiar'
}

const guideTab: HostPanelTab = {
  id: 'guide',
  title: 'Vibe Pets',
  closable: 'compact',
}

const toneOf = (rarity: string | undefined): 'success' | 'warning' | 'danger' | undefined => {
  if (rarity === 'uncommon') return 'success'
  if (rarity === 'rare') return 'warning'
  if (rarity === 'anomaly') return 'danger'

  return undefined
}

function Sprite(props: { speciesID: string; prismatic: boolean; size?: number }) {
  const species = () => speciesOf(props.speciesID)

  return (
    <Show when={species()}>
      {(pet: () => Species) => (
        <div
          style={{
            display: 'inline-block',
            'font-family': 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            'font-size': `${props.size ?? 14}px`,
            'line-height': '1',
            'white-space': 'pre',
            'user-select': 'none',
          }}
        >
          <For each={spriteRuns(pet(), props.prismatic)}>
            {row => (
              <div style={{ display: 'flex' }}>
                <For each={row}>
                  {run => (
                    <span style={{ color: run.color, 'background-color': run.backgroundColor }}>{run.text}</span>
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      )}
    </Show>
  )
}

function Tabs(props: { tab: PanelTab; onPick: (next: PanelTab) => void }) {
  const entries: readonly { id: PanelTab; label: string }[] = [
    { id: 'familiar', label: 'Familiar' },
    { id: 'guide', label: 'Field guide' },
    { id: 'log', label: 'Log' },
    { id: 'card', label: 'Card' },
  ]

  return (
    <div style={{ display: 'flex', gap: '4px', 'flex-wrap': 'wrap', 'margin-bottom': '12px' }}>
      <For each={entries}>
        {entry => (
          <button
            type="button"
            onClick={() => props.onPick(entry.id)}
            style={{
              background: props.tab === entry.id ? 'rgba(111,211,242,.16)' : 'transparent',
              border: `1px solid ${props.tab === entry.id ? 'rgba(111,211,242,.65)' : 'rgba(255,255,255,.14)'}`,
              color: props.tab === entry.id ? '#eafcff' : 'inherit',
              'border-radius': '999px',
              padding: '4px 9px',
              cursor: 'pointer',
              font: 'inherit',
              'font-size': '12px',
            }}
          >
            {entry.label}
          </button>
        )}
      </For>
    </div>
  )
}

function FamiliarTab(props: { state: VibePetsState }) {
  const familiar = () => props.state.familiar

  return (
    <Show when={familiar()} fallback={<p style={{ opacity: .65 }}>No pet yet. Work fills the egg.</p>}>
      {(pet: () => NonNullable<VibePetsState['familiar']>) => (
        <div style={{ display: 'flex', gap: '16px', 'align-items': 'center' }}>
          <Sprite speciesID={pet().id} prismatic={pet().isPrismatic} size={15} />
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '3px' }}>
            <strong>{pet().title}</strong>
            <span style={{ opacity: .7, 'font-size': '12px' }}>
              {pet().rarity} · {pet().affinity}
              {pet().isPrismatic ? ' · prismatic' : ''}
            </span>
            <span style={{ color: '#ffd66b', 'font-size': '13px' }}>
              {starsOf(pet().stars, props.state.options.glyphs)}
            </span>
            <span style={{ opacity: .62, 'font-size': '12px', 'line-height': '1.4' }}>{pet().flavor}</span>
          </div>
        </div>
      )}
    </Show>
  )
}

function GuideTab(props: { state: VibePetsState; onFocus: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '5px' }}>
      <p style={{ opacity: .65, 'font-size': '12px', margin: '0 0 4px' }}>
        Found {props.state.found} / {props.state.total} — duplicates add stars
      </p>
      <For each={props.state.guide}>
        {entry => (
          <div style={{ display: 'flex', gap: '8px', 'align-items': 'baseline', 'font-size': '13px' }}>
            <span style={{ width: '18px' }}>{entry.owned ? entry.glyph : '?'}</span>
            <span style={{ flex: 1, opacity: entry.owned ? 1 : .45 }}>
              {entry.owned ? entry.name : '???'}
            </span>
            <span style={{ opacity: .7, 'font-size': '11px' }}>
              {entry.owned ? starsOf(entry.stars, props.state.options.glyphs) : ''}
            </span>
            {entry.active ? (
              <span style={{ color: '#8ee6a8', 'font-size': '11px' }}>active</span>
            ) : entry.owned ? (
              <button
                type="button"
                onClick={() => props.onFocus(entry.id)}
                style={{ background: 'none', border: 0, color: '#6fd3f2', cursor: 'pointer', font: 'inherit', 'font-size': '11px' }}
              >
                set active
              </button>
            ) : null}
          </div>
        )}
      </For>
    </div>
  )
}

function LogTab(props: { state: VibePetsState }) {
  return (
    <Show when={props.state.log.length > 0} fallback={<p style={{ opacity: .65 }}>No deeds yet.</p>}>
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '5px', 'font-size': '12px' }}>
        <For each={props.state.log}>{entry => <div style={{ opacity: .8 }}>{entry.text}</div>}</For>
      </div>
    </Show>
  )
}

function CardTab(props: { card: VibePetsCard | null; loading: boolean; onCopy: () => void }) {
  return (
    <Show
      when={props.card}
      fallback={<p style={{ opacity: .65 }}>{props.loading ? 'Drawing the card…' : 'Run /card to draw the card.'}</p>}
    >
      {(card: () => VibePetsCard) => (
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '10px' }}>
          <pre
            style={{
              margin: 0,
              'font-family': 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
              'font-size': '11px',
              'line-height': '1.2',
              'white-space': 'pre',
              overflow: 'auto',
            }}
          >{card().card}</pre>
          <div style={{ display: 'flex', gap: '8px', 'align-items': 'center', 'flex-wrap': 'wrap' }}>
            <button
              type="button"
              onClick={props.onCopy}
              style={{ font: 'inherit', 'font-size': '12px', 'white-space': 'nowrap', 'flex-shrink': 0 }}
            >
              Copy card
            </button>
            <span style={{ opacity: .6, 'font-size': '11px' }}>{card().footer}</span>
          </div>
        </div>
      )}
    </Show>
  )
}

function VibePetsPanel(props: {
  state: VibePetsState | null
  tab: PanelTab
  card: VibePetsCard | null
  cardLoading: boolean
  onTab: (next: PanelTab) => void
  onFocus: (id: string) => void
  onCopy: () => void
}) {
  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', 'min-width': 0 }}>
      <Tabs tab={props.tab} onPick={props.onTab} />
      <Show when={props.state} fallback={<p style={{ opacity: .65 }}>Loading Vibe Pets…</p>}>
        {(state: () => VibePetsState) => (
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
            <Show when={props.tab === 'familiar'}>
              <FamiliarTab state={state()} />
              <div style={{ 'font-size': '13px' }}>
                Egg {barOf(state().progress / state().hatchCost, 12, state().options.glyphs)} {state().progress}/
                {state().hatchCost}
              </div>
              <div style={{ opacity: .65, 'font-size': '12px' }}>
                Found {state().found} of {state().total} · {state().hatches} hatches
              </div>
            </Show>
            <Show when={props.tab === 'guide'}>
              <GuideTab state={state()} onFocus={props.onFocus} />
            </Show>
            <Show when={props.tab === 'log'}>
              <LogTab state={state()} />
            </Show>
            <Show when={props.tab === 'card'}>
              <CardTab card={props.card} loading={props.cardLoading} onCopy={props.onCopy} />
            </Show>
          </div>
        )}
      </Show>
    </div>
  )
}

export default Plugin.define({
  setup(ctx) {
    const [state, setState] = createSignal<VibePetsState | null>(null)
    const [tab, setTab] = createSignal<PanelTab>('familiar')
    const [card, setCard] = createSignal<VibePetsCard | null>(null)
    const [isLoadingCard, setLoadingCard] = createSignal(false)
    const pets = ctx.client.rpc(VibePetsRpc) as unknown as PetsClient

    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let retries = 0

    // Route calls to the plugin instance that serves the open session, so the
    // card names the session's repo instead of whichever instance answers.
    const at = (): CallOptions | undefined => {
      const directory = ctx.sessions.current()?.location?.directory

      return directory ? { location: { directory } } : undefined
    }

    const loadCard = async (): Promise<VibePetsCard | null> => {
      setLoadingCard(true)

      try {
        const next = await pets.card({}, at())
        setCard(next)

        return next
      } catch {
        return null
      } finally {
        setLoadingCard(false)
      }
    }

    const refresh = (): void => {
      void pets
        .getState({}, at())
        .then(next => {
          retries = 0

          if (retryTimer !== undefined) {
            clearTimeout(retryTimer)
            retryTimer = undefined
          }

          setState(next)
        })
        .catch(() => {
          // The GUI can mount before the server plugin answers. Try again,
          // then let opening the panel or a changed event finish the job.
          if (retryTimer !== undefined || retries >= 30) return

          retries += 1
          retryTimer = setTimeout(() => {
            retryTimer = undefined
            refresh()
          }, 1000)
        })

      // Keep an already shown card in step with the save it is describing.
      if (card() !== null) void loadCard()
    }

    const copyCard = (): void => {
      void (async () => {
        const current = await loadCard()

        if (current === null) {
          ctx.toast.show({ title: 'Vibe Pets', description: 'Vibe Pets is still loading', variant: 'default' })

          return
        }

        try {
          await ctx.system.copy(current.card)
          ctx.toast.show({ title: 'Vibe Pets', description: 'Card copied', variant: 'success' })
        } catch {
          ctx.toast.show({ title: 'Vibe Pets', description: 'Could not copy the card', variant: 'error' })
        }
      })()
    }

    const showTab = (next: PanelTab): void => {
      setTab(next)

      if (state() === null) refresh()
      if (next === 'card') void loadCard()
    }

    const open = (next: PanelTab): void => {
      setTab(next)

      if (state() === null) refresh()

      const session = ctx.sessions.current()

      if (!session) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Open a session first', variant: 'default' })

        return
      }

      ctx.layout.open(`${ctx.id}:guide`, session)
    }

    const showCard = async (footerOnly: boolean): Promise<void> => {
      const next = await loadCard()

      if (next === null) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Vibe Pets is still loading', variant: 'default' })

        return
      }

      if (!footerOnly) {
        open('card')

        return
      }

      try {
        await ctx.system.copy(next.footer)
        ctx.toast.show({ title: 'Vibe Pets', description: 'Footer copied', variant: 'success' })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not copy the footer', variant: 'error' })
      }
    }

    ctx.add(ComposerPill, {
      id: 'band',
      order: 10,
      show: () => {
        const current = state()

        if (current === null) return undefined

        return {
          label: `${current.familiar?.name ?? 'No pet yet'} · ${current.progress}/${current.hatchCost}`,
          title: 'Vibe Pets',
          tone: toneOf(current.familiar?.rarity),
          run: () => open('familiar'),
        }
      },
    })

    ctx.add(Panel, {
      id: 'guide',
      region: 'side',
      width: 'narrow',
      list: input => (input.open.includes('guide') ? [guideTab] : []),
      render: () => (
        <VibePetsPanel
          state={state()}
          tab={tab()}
          card={card()}
          cardLoading={isLoadingCard()}
          onTab={showTab}
          onFocus={id => {
            void pets.focus({ speciesID: id }, at()).then(refresh).catch(() => undefined)
          }}
          onCopy={copyCard}
        />
      ),
    })

    ctx.add(Command, {
      id: 'pets',
      title: 'Open Vibe Pets',
      group: 'Vibe Pets',
      suggested: true,
      slash: { name: 'pets', arguments: true },
      run: input => open(tabOf(input)),
    })

    ctx.add(Command, {
      id: 'card',
      title: 'Show the Vibe Pets card',
      group: 'Vibe Pets',
      slash: { name: 'card', arguments: true },
      run: input => showCard((input ?? '').toLowerCase().includes('--footer')),
    })

    const offChanged = pets.events.on('changed', refresh)
    const offHatched = pets.events.on('hatched', event => {
      ctx.toast.show({
        title: 'Vibe Pets',
        description: String(event.data?.label ?? 'A pet hatched!'),
        variant: 'success',
      })
    })

    refresh()

    return () => {
      offChanged()
      offHatched()

      if (retryTimer !== undefined) {
        clearTimeout(retryTimer)
        retryTimer = undefined
      }
    }
  },
})
