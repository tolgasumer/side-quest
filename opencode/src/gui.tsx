/** @jsxImportSource solid-js */
import { For, Show, createSignal } from 'solid-js'

import { Command, ComposerPill, Panel, Plugin } from '@opencode/plugin/gui'
import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'

import { RARITY_LABELS, speciesOf } from '../../plugins/vibe-pets/hooks/pets/catalog'
import { decodePostcard } from '../../plugins/vibe-pets/hooks/pets/postcard'
import { rankOf } from '../../plugins/vibe-pets/hooks/pets/rank'
import { spriteRuns } from '../../plugins/vibe-pets/hooks/pets/sprite'
import { elementTitleOf, stageMarkOf, stageOf } from '../../plugins/vibe-pets/hooks/pets/stage'
import { eggBarOf, eggTellOf, starsOf } from '../../plugins/vibe-pets/hooks/pets/text'
import type { Species, Stage } from '../../plugins/vibe-pets/hooks/pets/types'
import { VibePetsRpc, type KeepsakeView, type PanelTab, type VibePetsCard, type VibePetsState, type VisitorView } from './rpc'

type CallOptions = { location?: { directory: string } }

type HatchView = {
  id: string
  isNew: boolean
  label: string
  name: string
  rarity: string
  stars: number
  rank: string
  level: number
  isRankUp: boolean
  isKeepsake: boolean
  isEvolution: boolean
  stage: Stage
  completedType?: string
}

const RARITY_INK: Record<string, string> = {
  common: '#8b9bb4',
  uncommon: '#43e1b3',
  rare: '#feae34',
  anomaly: '#f0a6ff',
}

const TYPE_INK: Record<string, string> = {
  fire: '#ffb86b',
  water: '#75e3ff',
  earth: '#43e1b3',
  air: '#c7a6ff',
}

const typeInkOf = (type: string | undefined): string => TYPE_INK[type ?? 'fire'] ?? '#ffb86b'

const inkOf = (rarity: string | undefined): string => RARITY_INK[rarity ?? 'common'] ?? RARITY_INK.common ?? '#8b9bb4'

type PetsClient = {
  getState: (input: Record<string, never>, options?: CallOptions) => Promise<VibePetsState>
  card: (input: Record<string, never>, options?: CallOptions) => Promise<VibePetsCard>
  focus: (input: { speciesID: string }, options?: CallOptions) => Promise<unknown>
  rename: (input: { nickname: string }, options?: CallOptions) => Promise<unknown>
  keepsake: (input: { speciesID: string }, options?: CallOptions) => Promise<unknown>
  visit: (input: { code: string }, options?: CallOptions) => Promise<unknown>
  events: {
    on: (name: string, handler: (event: { data?: Record<string, unknown> }) => void) => () => void
  }
}

const tabOf = (input: string | undefined): PanelTab => {
  const word = (input ?? '').trim().toLowerCase().split(/\s+/)[0]

  if (word === 'keep' || word === 'keepsake') return 'familiar'
  if (word === 'pet' || word === 'familiar') return 'familiar'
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

function Sprite(props: { speciesID: string; stage: Stage; size?: number }) {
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
          <For each={spriteRuns(pet(), props.stage)}>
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
    { id: 'familiar', label: 'Pet' },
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

function HatchReveal(props: { hatch: HatchView; state: VibePetsState; onDismiss: () => void }) {
  const entry = () => props.state.guide.find(candidate => candidate.id === props.hatch.id)
  const ink = () => inkOf(props.hatch.rarity)
  const stage = () => props.hatch.stage ?? stageOf(props.hatch.stars)
  const stageLabel = () => (stage() === 3 ? 'radiant' : stage() === 2 ? 'grown' : '')
  const rarityText = () =>
    RARITY_LABELS[props.hatch.rarity as keyof typeof RARITY_LABELS] ?? props.hatch.rarity
  const title = () => {
    const current = entry()

    if (current === undefined) return props.hatch.name

    const earned = elementTitleOf(current.affinityID, props.hatch.stars)

    return earned === '' ? props.hatch.name : `${props.hatch.name} ${earned}`
  }
  const tag = () =>
    props.hatch.isKeepsake
      ? 'Keepsake'
      : props.hatch.isNew
        ? props.hatch.rarity === 'anomaly'
          ? 'Mythic'
          : 'New'
        : props.hatch.isEvolution
          ? stage() === 3
            ? 'Radiant'
            : 'Evolved'
          : stage() === 3
            ? 'Maxed'
            : 'Another star'

  return (
    <div
      class="vp-rise"
      style={{
        position: 'relative',
        display: 'flex',
        gap: '14px',
        'align-items': 'center',
        padding: '12px',
        'margin-bottom': '12px',
        'border-radius': '14px',
        border: `1px solid ${ink()}aa`,
        background: `linear-gradient(160deg, ${ink()}24, rgba(255,255,255,.02) 70%)`,
        'box-shadow': `0 0 26px ${ink()}44`,
      }}
    >
      <div style={{ display: 'flex', 'flex-direction': 'column', 'align-items': 'center', gap: '5px' }}>
        <div style={{ padding: '6px', 'border-radius': '12px', background: `${ink()}18` }}>
          <Sprite speciesID={props.hatch.id} stage={stage()} size={17} />
        </div>
        <span style={{ color: ink(), 'font-size': '10px', 'letter-spacing': '.08em', 'text-transform': 'uppercase' }}>
          {tag()}
        </span>
      </div>
      <div style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', flex: 1, 'min-width': 0 }}>
        <strong style={{ 'font-size': '15px' }}>
          {stage() === 3 ? '✦ ' : stage() === 2 ? '✧ ' : ''}
          {title()}
        </strong>
        <span style={{ color: ink(), 'font-size': '12px' }}>
          {rarityText()}
          {stageLabel() === '' ? '' : ` · ${stageLabel()}`}
          {entry() ? ` · ${entry()!.affinity}` : ''}
        </span>
        <span style={{ color: '#ffd66b', 'font-size': '13px' }}>
          {starsOf(props.hatch.stars, props.state.options.glyphs)}
        </span>
        <span style={{ opacity: .7, 'font-size': '12px', 'line-height': '1.35' }}>{entry()?.flavor ?? ''}</span>
        <span style={{ opacity: .55, 'font-size': '11px' }}>{props.hatch.label}</span>
        {props.hatch.isEvolution ? (
          <span style={{ color: '#8ee6a8', 'font-size': '12px' }}>
            {stage() === 3 ? 'Radiant form' : 'Grown form'}
          </span>
        ) : null}
        {props.hatch.isRankUp ? (
          <span style={{ color: '#ffd66b', 'font-size': '12px' }}>
            Promoted to {props.hatch.rank} · Lv. {props.hatch.level}
          </span>
        ) : null}
        {props.hatch.completedType ? (
          <span style={{ color: '#8ee6a8', 'font-size': '12px' }}>
            {props.hatch.completedType} collection complete
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={props.onDismiss}
        aria-label="Dismiss the hatch"
        style={{
          position: 'absolute',
          top: '6px',
          right: '8px',
          background: 'none',
          border: 0,
          color: 'inherit',
          opacity: .55,
          cursor: 'pointer',
          font: 'inherit',
          'font-size': '14px',
        }}
      >
        ×
      </button>
    </div>
  )
}

function FamiliarTab(props: { state: VibePetsState }) {
  const familiar = () => props.state.familiar
  const ink = () => inkOf(familiar()?.rarity)

  return (
    <Show when={familiar()} fallback={<p style={{ opacity: .65 }}>No pets yet. Work fills the egg.</p>}>
      {(pet: () => NonNullable<VibePetsState['familiar']>) => (
        <div style={{ display: 'flex', gap: '16px', 'align-items': 'center' }}>
          <div
            style={{
              padding: '10px',
              'border-radius': '14px',
              border: `1px solid ${ink()}55`,
              background: `radial-gradient(circle at 50% 38%, ${ink()}26, rgba(255,255,255,.02) 70%)`,
              'box-shadow':
                pet().stage === 3
                  ? `0 0 20px ${ink()}66`
                  : pet().stage === 2
                    ? `0 0 12px ${ink()}33`
                    : 'none',
            }}
          >
            <Sprite speciesID={pet().id} stage={pet().stage} size={18} />
          </div>
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': 0 }}>
            <strong style={{ 'font-size': '15px' }}>
              {pet().stage === 3 ? '✦ ' : pet().stage === 2 ? '✧ ' : ''}
              {pet().title}
            </strong>
            <span style={{ opacity: .75, 'font-size': '12px' }}>
              <span style={{ color: ink(), 'font-weight': 600 }}>{RARITY_LABELS[pet().rarity]}</span> · {pet().affinity}
              {pet().stageLabel === '' ? '' : ` · ${pet().stageLabel}`}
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

function KeepsakeBox(props: { keepsake: KeepsakeView; onPick: (id: string) => void }) {
  return (
    <div
      class="vp-fade"
      style={{
        border: '1px solid rgba(255,214,107,.35)',
        background: 'rgba(255,214,107,.06)',
        'border-radius': '10px',
        padding: '9px 10px',
        display: 'flex',
        'flex-direction': 'column',
        gap: '6px',
      }}
    >
      <div style={{ display: 'flex', 'justify-content': 'space-between', 'align-items': 'baseline' }}>
        <strong style={{ 'font-size': '13px', color: '#ffd66b' }}>Keepsake egg</strong>
        <span style={{ opacity: .6, 'font-size': '11px' }}>
          {props.keepsake.chosen === null ? 'pick one' : 'chosen'}
        </span>
      </div>
      <span style={{ opacity: .65, 'font-size': '11px' }}>
        {props.keepsake.chosen === null ? 'Pick one for the next hatch.' : 'Fill the egg to hatch it.'}
      </span>
      <div style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap' }}>
        <For each={props.keepsake.options}>
          {(option, index) => (
            <button
              type="button"
              onClick={() => props.onPick(option.id)}
              style={{
                font: 'inherit',
                'font-size': '11px',
                padding: '4px 8px',
                'border-radius': '999px',
                border: `1px solid ${props.keepsake.chosen === option.id ? '#ffd66b' : 'rgba(255,255,255,.16)'}`,
                background: props.keepsake.chosen === option.id ? 'rgba(255,214,107,.18)' : 'transparent',
                color: props.keepsake.chosen === option.id ? '#ffe6a3' : 'inherit',
                cursor: 'pointer',
              }}
            >
              {index() + 1}. {RARITY_LABELS[option.rarity]} · {option.affinity}
              {option.stars > 0 ? ` ${'★'.repeat(option.stars)}` : ''}
            </button>
          )}
        </For>
      </div>
    </div>
  )
}

function VisitorBox(props: { visitor: VisitorView; glyphs: 'emoji' | 'ascii'; onDismiss: () => void }) {
  const ink = () => inkOf(props.visitor.rarity)

  return (
    <div
      class="vp-fade"
      style={{
        border: '1px solid rgba(255,255,255,.14)',
        background: 'rgba(255,255,255,.03)',
        'border-radius': '10px',
        padding: '9px 10px',
        display: 'flex',
        'flex-direction': 'column',
        gap: '5px',
      }}
    >
      <div style={{ display: 'flex', gap: '10px', 'align-items': 'center' }}>
        <div style={{ padding: '4px', 'border-radius': '8px', background: `${ink()}18` }}>
          <Sprite speciesID={props.visitor.id} stage={props.visitor.stage} size={12} />
        </div>
        <div style={{ display: 'flex', 'flex-direction': 'column', gap: '2px', 'min-width': 0, flex: 1 }}>
          <strong style={{ 'font-size': '13px' }}>{props.visitor.title}</strong>
          <span style={{ color: ink(), 'font-size': '11px' }}>
            {RARITY_LABELS[props.visitor.rarity]} · {props.visitor.affinity}
            {props.visitor.stageLabel === '' ? '' : ` · ${props.visitor.stageLabel}`}{' '}
            {starsOf(props.visitor.stars, props.glyphs)}
          </span>
          <span style={{ opacity: .6, 'font-size': '11px' }}>
            Visiting{props.visitor.project === null ? '' : ` from ${props.visitor.project}`}
            {props.visitor.hatches > 0 ? ` · ${props.visitor.hatches} hatches` : ''}
          </span>
        </div>
        <button
          type="button"
          onClick={props.onDismiss}
          style={{ font: 'inherit', 'font-size': '11px', background: 'none', border: 0, color: '#6fd3f2', cursor: 'pointer' }}
        >
          Dismiss
        </button>
      </div>
      <span style={{ opacity: .62, 'font-size': '11px', 'line-height': '1.35' }}>{props.visitor.flavor}</span>
      <span style={{ opacity: .45, 'font-size': '10px' }}>not part of your guide</span>
    </div>
  )
}

function RankRow(props: { state: VibePetsState }) {
  const rank = () => rankOf(props.state.hatches)
  const fraction = () => {
    const next = rank().nextAt

    if (next === null) return 1

    const span = next - rank().at

    return span <= 0 ? 1 : Math.min(1, Math.max(0, (props.state.hatches - rank().at) / span))
  }

  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px' }}>
      <div style={{ display: 'flex', 'align-items': 'baseline', gap: '8px', 'font-size': '12px' }}>
        <span style={{ color: '#6fd3f2', 'font-weight': 600 }}>{rank().name}</span>
        <span style={{ opacity: .72 }}>Lv. {rank().level}</span>
        <span style={{ opacity: .5 }}>
          {rank().nextName === null ? 'top rank' : `${rank().toNext} to ${rank().nextName}`}
        </span>
      </div>
      <div
        style={{
          height: '5px',
          'border-radius': '3px',
          background: 'rgba(255,255,255,.08)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${Math.round(fraction() * 100)}%`,
            height: '100%',
            background: '#6fd3f2',
            'border-radius': '3px',
          }}
        />
      </div>
    </div>
  )
}

function CollectionMeter(props: { state: VibePetsState }) {
  return (
    <div style={{ display: 'flex', gap: '3px', margin: '0 0 6px' }} aria-hidden="true">
      <For each={props.state.guide}>
        {entry => (
          <span
            title={entry.owned ? `${entry.name} · ${RARITY_LABELS[entry.rarity]}` : 'Not seen'}
            style={{
              flex: 1,
              height: '6px',
              'border-radius': '3px',
              background: entry.owned ? inkOf(entry.rarity) : 'rgba(255,255,255,.08)',
              opacity: entry.owned ? 1 : .7,
            }}
          />
        )}
      </For>
    </div>
  )
}

function GuideTab(props: { state: VibePetsState; onFocus: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '5px' }}>
      <p style={{ opacity: .65, 'font-size': '12px', margin: '0 0 4px' }}>
        Found {props.state.found} / {props.state.total} — duplicates grow them up
      </p>
      <div style={{ display: 'flex', gap: '7px', 'align-items': 'baseline', 'font-size': '11px', 'flex-wrap': 'wrap' }}>
        <span style={{ opacity: .55 }}>Types</span>
        <For each={props.state.types}>
          {entry => (
            <span
              style={{
                color: typeInkOf(entry.id),
                opacity: entry.complete ? 1 : .55,
                'font-weight': entry.complete ? 600 : 400,
              }}
            >
              {entry.label}{entry.complete ? ' ✓' : ''}
            </span>
          )}
        </For>
      </div>
      <CollectionMeter state={props.state} />
      <For each={props.state.guide}>
        {entry => (
          <div style={{ display: 'flex', gap: '8px', 'align-items': 'baseline', 'font-size': '13px' }}>
            <span style={{ width: '18px' }}>{entry.owned ? entry.glyph : '?'}</span>
            <span
              style={{
                flex: 1,
                color: entry.owned ? inkOf(entry.rarity) : undefined,
                opacity: entry.owned ? 1 : .45,
                'min-width': 0,
              }}
            >
              {entry.owned ? entry.name : '???'}
            </span>
            <span style={{ color: 'inherit', opacity: .55, 'font-size': '11px' }}>
              {entry.affinity}
            </span>
            <span style={{ opacity: .7, 'font-size': '11px' }}>
              {entry.owned ? starsOf(entry.stars, props.state.options.glyphs) : ''}
            </span>
            <span style={{ color: '#ffd66b', 'font-size': '11px' }}>
              {entry.owned ? stageMarkOf(entry.stars, props.state.options.glyphs === 'ascii') : ''}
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

function CardTab(props: {
  card: VibePetsCard | null
  loading: boolean
  onCopy: () => void
  onCopyLink: () => void
  onCopyVisit: () => void
}) {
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
            <button
              type="button"
              onClick={props.onCopyLink}
              disabled={card().link === null}
              style={{ font: 'inherit', 'font-size': '12px', 'white-space': 'nowrap', 'flex-shrink': 0 }}
            >
              Copy link
            </button>
            <button
              type="button"
              onClick={props.onCopyVisit}
              disabled={card().code === null}
              style={{ font: 'inherit', 'font-size': '12px', 'white-space': 'nowrap', 'flex-shrink': 0 }}
            >
              Copy visit code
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
  hatch: HatchView | null
  onTab: (next: PanelTab) => void
  onFocus: (id: string) => void
  onKeepsake: (id: string) => void
  onDismissVisitor: () => void
  onCopy: () => void
  onCopyLink: () => void
  onCopyVisit: () => void
  onDismiss: () => void
}) {
  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', 'min-width': 0 }}>
      <style>{`
        @keyframes vp-rise {
          from { opacity: 0; transform: translateY(5px) scale(.99); }
          to { opacity: 1; transform: none; }
        }
        @keyframes vp-fade {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: none; }
        }
        .vp-rise { animation: vp-rise .32s ease-out both; }
        .vp-fade { animation: vp-fade .26s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .vp-rise, .vp-fade { animation: none !important; }
        }
      `}</style>
      <Tabs tab={props.tab} onPick={props.onTab} />
      <Show when={props.hatch && props.state}>
        <HatchReveal
          hatch={props.hatch as HatchView}
          state={props.state as VibePetsState}
          onDismiss={props.onDismiss}
        />
      </Show>
      <Show when={props.state} fallback={<p style={{ opacity: .65 }}>Loading Vibe Pets…</p>}>
        {(state: () => VibePetsState) => (
          <div style={{ display: 'flex', 'flex-direction': 'column', gap: '12px' }}>
            <Show when={props.tab === 'familiar'}>
              <FamiliarTab state={state()} />
              <Show when={state().keepsake}>
                {(keepsake: () => KeepsakeView) => <KeepsakeBox keepsake={keepsake()} onPick={props.onKeepsake} />}
              </Show>
              <Show when={state().visitor}>
                {(guest: () => VisitorView) => (
                  <VisitorBox
                    visitor={guest()}
                    glyphs={state().options.glyphs}
                    onDismiss={props.onDismissVisitor}
                  />
                )}
              </Show>
              <div
                style={{
                  'font-size': '13px',
                  color: state().progress >= state().hatchCost - 1 ? '#ffd66b' : undefined,
                }}
              >
                Egg {eggBarOf(state().progress, 12, state().options.glyphs)} {state().progress}/
                {state().hatchCost}
                {eggTellOf(state().progress) === null ? '' : ` · ${eggTellOf(state().progress)}`}
              </div>
              <div style={{ opacity: .65, 'font-size': '12px' }}>
                Found {state().found} of {state().total} · {state().hatches} hatches
              </div>
              <CollectionMeter state={state()} />
              <RankRow state={state()} />
              <div style={{ color: '#6fd3f2', 'font-size': '12px' }}>
                Next: {state().goal ?? 'Field guide complete'}
              </div>
            </Show>
            <Show when={props.tab === 'guide'}>
              <GuideTab state={state()} onFocus={props.onFocus} />
            </Show>
            <Show when={props.tab === 'log'}>
              <LogTab state={state()} />
            </Show>
            <Show when={props.tab === 'card'}>
              <CardTab
                card={props.card}
                loading={props.cardLoading}
                onCopy={props.onCopy}
                onCopyLink={props.onCopyLink}
                onCopyVisit={props.onCopyVisit}
              />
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
    const [hatch, setHatch] = createSignal<HatchView | null>(null)
    const [gain, setGain] = createSignal<{ label: string } | null>(null)
    const pets = ctx.client.rpc(VibePetsRpc) as unknown as PetsClient

    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let hatchTimer: ReturnType<typeof setTimeout> | undefined
    let gainTimer: ReturnType<typeof setTimeout> | undefined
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

    /** Names the active pet. An empty name clears it and shows the species name again. */
    const nameFamiliar = async (nickname: string): Promise<void> => {
      const current = state()

      if (current === null) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Vibe Pets is still loading', variant: 'default' })

        return
      }

      if (current.familiar === null) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'No pet yet. Work fills the egg.', variant: 'default' })

        return
      }

      try {
        await pets.rename({ nickname }, at())
        refresh()
        ctx.toast.show({
          title: 'Vibe Pets',
          description: nickname.trim() === '' ? 'Name cleared' : `Named ${nickname.trim()}`,
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not name the pet', variant: 'error' })
      }
    }

    /** Picks one of the rank-up keepsake eggs. */
    const chooseKeepsake = async (speciesID: string): Promise<void> => {
      try {
        await pets.keepsake({ speciesID }, at())
        refresh()
        ctx.toast.show({ title: 'Vibe Pets', description: 'Keepsake chosen', variant: 'success' })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not choose the keepsake', variant: 'error' })
      }
    }

    /** Loads a postcard as a session visitor. An empty code clears it. */
    const visitPostcard = async (code: string): Promise<void> => {
      const trimmed = code.trim()
      const card = trimmed === '' ? null : decodePostcard(trimmed)

      if (trimmed !== '' && card === null) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'That postcard did not decode', variant: 'error' })

        return
      }

      try {
        await pets.visit({ code: trimmed }, at())
        refresh()
        ctx.toast.show({
          title: 'Vibe Pets',
          description: trimmed === '' ? 'Visitor cleared' : `${card?.t ?? 'A pet'} is visiting`,
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not load the postcard', variant: 'error' })
      }
    }

    const copyLink = (): void => {
      void (async () => {
        const current = await loadCard()

        if (current?.link == null) {
          ctx.toast.show({ title: 'Vibe Pets', description: 'No share link yet', variant: 'default' })

          return
        }

        try {
          await ctx.system.copy(current.link)
          ctx.toast.show({ title: 'Vibe Pets', description: 'Share link copied', variant: 'success' })
        } catch {
          ctx.toast.show({ title: 'Vibe Pets', description: 'Could not copy the link', variant: 'error' })
        }
      })()
    }

    const copyVisit = (): void => {
      void (async () => {
        const current = await loadCard()

        if (current?.code == null) {
          ctx.toast.show({ title: 'Vibe Pets', description: 'No visit code yet', variant: 'default' })

          return
        }

        try {
          await ctx.system.copy(`/pets visit ${current.code}`)
          ctx.toast.show({ title: 'Vibe Pets', description: 'Visit code copied', variant: 'success' })
        } catch {
          ctx.toast.show({ title: 'Vibe Pets', description: 'Could not copy the visit code', variant: 'error' })
        }
      })()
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

    const dismissHatch = (): void => {
      if (hatchTimer !== undefined) {
        clearTimeout(hatchTimer)
        hatchTimer = undefined
      }

      setHatch(null)
    }

    ctx.add(ComposerPill, {
      id: 'band',
      order: 10,
      show: () => {
        const current = state()

        if (current === null) return undefined

        const glyphs = current.options.glyphs
        const ascii = glyphs === 'ascii'
        const glyph = current.familiar?.glyph ?? (ascii ? '*' : '🥚')
        const name = current.familiar?.name ?? 'No pet yet'
        const stars = current.familiar ? ` ${starsOf(current.familiar.stars, glyphs)}` : ''
        const boost = gain()
        const bar = eggBarOf(current.progress, 7, glyphs)
        const spark = ascii ? '*' : '✦'
        const tell =
          boost === null && current.progress >= current.hatchCost - 1 ? ' · one to go' : ''
        return {
          label: boost
            ? `${spark} ${boost.label} · ${glyph} ${name}${stars}`
            : `${glyph} ${name}${stars} · ${bar}${tell}`,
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
          hatch={hatch()}
          onTab={showTab}
          onFocus={id => {
            void pets.focus({ speciesID: id }, at()).then(refresh).catch(() => undefined)
          }}
          onKeepsake={id => {
            void chooseKeepsake(id)
          }}
          onDismissVisitor={() => {
            void visitPostcard('')
          }}
          onCopy={copyCard}
          onCopyLink={copyLink}
          onCopyVisit={copyVisit}
          onDismiss={dismissHatch}
        />
      ),
    })

    ctx.add(Command, {
      id: 'pets',
      title: 'Open Vibe Pets',
      group: 'Vibe Pets',
      suggested: true,
      slash: { name: 'pets', arguments: true },
      run: input => {
        const words = (input ?? '').trim().split(/\s+/).filter(word => word !== '')
        const word = (words[0] ?? '').toLowerCase()

        if (word === 'name' || word === 'rename') {
          void nameFamiliar(words.slice(1).join(' '))

          return
        }

        if (word === 'visit') {
          void visitPostcard(words.slice(1).join(' '))

          return
        }

        open(tabOf(input))
      },
    })

    ctx.add(Command, {
      id: 'card',
      title: 'Show the Vibe Pets card',
      group: 'Vibe Pets',
      slash: { name: 'card', arguments: true },
      run: input => {
        const words = (input ?? '').toLowerCase().split(/\s+/)

        if (words.includes('--link')) {
          copyLink()

          return
        }

        return showCard(words.includes('--footer'))
      },
    })

    const offChanged = pets.events.on('changed', refresh)
    const offActed = pets.events.on('acted', event => {
      const label = typeof event.data?.label === 'string' ? event.data.label : ''

      if (label === '') return

      if (gainTimer !== undefined) clearTimeout(gainTimer)

      setGain({ label })
      gainTimer = setTimeout(() => {
        gainTimer = undefined
        setGain(null)
      }, 2500)
    })
    const offHatched = pets.events.on('hatched', event => {
      const data = event.data ?? {}
      const id = typeof data.id === 'string' ? data.id : ''
      const name = String(data.name ?? 'A pet')
      const label = String(data.label ?? `${name} hatched!`)
      const rank = typeof data.rank === 'string' ? data.rank : ''
      const level = typeof data.level === 'number' ? data.level : 0
      const isRankUp = data.isRankUp === true
      const completedType = typeof data.completedType === 'string' ? data.completedType : ''
      const isKeepsake = data.isKeepsake === true
      const hasKeepsake = data.hasKeepsake === true
      const isEvolution = data.isEvolution === true
      const stage: Stage = data.stage === 3 ? 3 : data.stage === 2 ? 2 : 1

      if (id !== '') {
        if (hatchTimer !== undefined) clearTimeout(hatchTimer)

        setHatch({
          id,
          isNew: data.isNew === true,
          label,
          name,
          rarity: typeof data.rarity === 'string' ? data.rarity : 'common',
          stars: typeof data.stars === 'number' ? data.stars : 1,
          rank,
          level,
          isRankUp,
          isKeepsake,
          isEvolution,
          stage,
          ...(completedType === '' ? {} : { completedType }),
        })
        hatchTimer = setTimeout(() => {
          hatchTimer = undefined
          setHatch(null)
        }, 8000)
      }

      ctx.toast.show({
        title: 'Vibe Pets',
        description:
          completedType === '' ? label : `${label} — ${completedType} collection complete`,
        variant: 'success',
      })

      if (isRankUp) {
        ctx.toast.show({
          title: 'Vibe Pets',
          description: `Promoted to ${rank}${level > 0 ? ` · Lv. ${level}` : ''}${hasKeepsake ? ' · Keepsake egg ready' : ''}`,
          variant: 'success',
        })
      }
    })

    refresh()

    return () => {
      offChanged()
      offActed()
      offHatched()

      if (retryTimer !== undefined) {
        clearTimeout(retryTimer)
        retryTimer = undefined
      }

      if (hatchTimer !== undefined) {
        clearTimeout(hatchTimer)
        hatchTimer = undefined
      }

      if (gainTimer !== undefined) {
        clearTimeout(gainTimer)
        gainTimer = undefined
      }
    }
  },
})
