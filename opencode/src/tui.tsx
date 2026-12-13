/** @jsxImportSource @opentui/solid */
import { For, Show, createSignal } from 'solid-js'

import { Plugin } from '@opencode/plugin/tui'

import { RARITY_LABELS } from '../../plugins/vibe-pets/hooks/pets/catalog'
import { decodePostcard } from '../../plugins/vibe-pets/hooks/pets/postcard'
import { stageMarkOf } from '../../plugins/vibe-pets/hooks/pets/stage'
import { barOf, eggBarOf, eggTellOf, starsOf } from '../../plugins/vibe-pets/hooks/pets/text'
import { rankOf } from '../../plugins/vibe-pets/hooks/pets/rank'
import { VibePetsRpc, type FamiliarView, type KeepsakeView, type PanelTab, type VibePetsCard, type VibePetsState, type VisitorView } from './rpc'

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

const GAIN_INK: Record<string, string> = {
  edit: '#75e3ff',
  delete: '#feae34',
  'test-green': '#43e1b3',
  commit: '#ffd66b',
}

const inkOf = (rarity: string | undefined): string => RARITY_INK[rarity ?? 'common'] ?? RARITY_INK.common ?? '#8b9bb4'

type PanelInput = {
  readonly name: string
  readonly sessionID: string
  readonly width: number
  readonly presentation: 'panel' | 'fullscreen'
  readonly focused: boolean
  readonly focus: () => void
  readonly close: () => void
  readonly toggleFullscreen: () => void
}

type PetsClient = {
  getState: (input: Record<string, never>) => Promise<VibePetsState>
  card: (input: Record<string, never>) => Promise<VibePetsCard>
  focus: (input: { speciesID: string }) => Promise<unknown>
  rename: (input: { nickname: string }) => Promise<unknown>
  keepsake: (input: { speciesID: string }) => Promise<unknown>
  visit: (input: { code: string }) => Promise<unknown>
  events: {
    on: (name: string, handler: (event: { data?: Record<string, unknown> }) => void) => () => void
  }
}

const tabOf = (input: string | undefined): PanelTab => {
  const word = (input ?? '').trim().toLowerCase().split(/\s+/)[0]

  if (word === 'pet' || word === 'familiar') return 'familiar'
  if (word === 'guide' || word === 'field') return 'guide'
  if (word === 'log' || word === 'deeds') return 'log'
  if (word === 'card') return 'card'

  return 'familiar'
}

const separatorOf = (state: VibePetsState): string => (state.options.glyphs === 'ascii' ? ' | ' : ' · ')

const BAND_GOLD = '#ffd66b'
const BAND_MUTED = '#5b6472'

type BandSpan = { text: string; fg?: string }

function barSpans(bar: string, fill: string, glow: boolean): BandSpan[] {
  const chars = [...bar]
  const solid: number[] = []

  chars.forEach((char, index) => {
    if (char === '█' || char === '=' || char === '╲' || char === '\\') solid.push(index)
  })

  const lit = new Set(solid.slice(glow ? -2 : -1))
  const spans: BandSpan[] = []

  chars.forEach((char, index) => {
    const crack = char === '╲' || char === '\\'
    const filled = char === '█' || char === '='
    const fg = crack || (filled && lit.has(index)) ? BAND_GOLD : filled ? fill : BAND_MUTED
    const last = spans.at(-1)

    if (last !== undefined && last.fg === fg) last.text += char
    else spans.push({ text: char, fg })
  })

  return spans
}

function bandRuns(state: VibePetsState | null, glow = false): BandSpan[] {
  if (state === null) return [{ text: 'Vibe Pets' }]

  const ascii = state.options.glyphs === 'ascii'
  const mark = state.familiar ? (ascii ? '*' : state.familiar.glyph) : ascii ? '*' : '🥚'
  const name = state.familiar?.name ?? 'No pet yet'
  const ink = state.familiar ? TYPE_INK[state.familiar.affinityID] : undefined
  const stars = state.familiar ? ` ${starsOf(state.familiar.stars, state.options.glyphs)}` : ''
  const separator = separatorOf(state)
  const bar = eggBarOf(state.progress, 7, state.options.glyphs)
  const tell = eggTellOf(state.progress)
  const spans: BandSpan[] = [
    { text: `${mark} ` },
    { text: name, fg: ink },
    { text: stars, fg: BAND_GOLD },
    { text: separator },
    ...barSpans(bar, ink ?? '#8b9bb4', glow),
    { text: ` ${state.progress}/${state.hatchCost}` },
  ]

  if (tell !== null) spans.push({ text: `${separator}${tell}`, fg: BAND_GOLD })

  spans.push({ text: `${separator}${state.found} found` })

  return spans
}

function Band(props: { state: VibePetsState | null; ceremony: HatchView | null; gain: { label: string; kind: string } | null }) {
  const ascii = () => props.state?.options.glyphs === 'ascii'
  const spark = () => (ascii() ? '*' : '✦')
  const dust = () => (ascii() ? '.' : '✧')
  const burst = (hatch: HatchView) => hatch.isNew || hatch.isEvolution

  return (
    <box flexDirection="column">
      <Show when={props.ceremony}>
        {(hatch: () => HatchView) => (
          <box flexDirection="row">
            <Show when={burst(hatch())}>
              <text fg={BAND_GOLD}>{`${spark()} ${dust()} `}</text>
            </Show>
            <text fg={inkOf(hatch().rarity)}>{hatch().label}</text>
            <Show when={burst(hatch())}>
              <text fg={BAND_GOLD}>{` ${dust()} ${spark()}`}</text>
            </Show>
          </box>
        )}
      </Show>
      <Show when={props.gain}>
        {(gain: () => { label: string; kind: string }) => (
          <box flexDirection="row">
            <text fg={BAND_GOLD}>{`${spark()} `}</text>
            <text fg={GAIN_INK[gain().kind] ?? '#6fd3f2'}>{gain().label}</text>
          </box>
        )}
      </Show>
      <box flexDirection="row">
        <For each={bandRuns(props.state, props.gain !== null)}>
          {(span: BandSpan) => <text fg={span.fg}>{span.text}</text>}
        </For>
      </box>
    </box>
  )
}

function Tabs(props: { tab: PanelTab }) {
  const labels: readonly { id: PanelTab; label: string }[] = [
    { id: 'familiar', label: 'Pet' },
    { id: 'guide', label: 'Field guide' },
    { id: 'log', label: 'Log' },
    { id: 'card', label: 'Card' },
  ]

  return (
    <box flexDirection="row">
      <For each={labels}>
        {entry => <text>{props.tab === entry.id ? `[${entry.label}]` : ` ${entry.label} `}</text>}
      </For>
    </box>
  )
}

function FamiliarTab(props: { state: VibePetsState }) {
  const familiar = () => props.state.familiar
  const tell = () => eggTellOf(props.state.progress)
  const ready = () => props.state.progress >= props.state.hatchCost - 1
  const rank = () => rankOf(props.state.hatches)

  return (
    <box flexDirection="column">
      <Show when={familiar()} fallback={<text>No pet yet. Work fills the egg.</text>}>
        {(pet: () => FamiliarView) => (
          <box flexDirection="column">
            <text fg={inkOf(pet().rarity)}>
              {pet().stage === 3 ? '* ' : pet().stage === 2 ? '^ ' : ''}
              {pet().name} {starsOf(pet().stars, props.state.options.glyphs)}
            </text>
            <text>
              {RARITY_LABELS[pet().rarity]} · {pet().affinity}
              {pet().stageLabel === '' ? '' : ` · ${pet().stageLabel}`}
            </text>
          </box>
        )}
      </Show>
      <text fg={ready() ? '#ffd66b' : undefined}>
        Egg {eggBarOf(props.state.progress, 12, props.state.options.glyphs)} {props.state.progress}/
        {props.state.hatchCost}
        {tell() === null ? '' : `${separatorOf(props.state)}${tell()}`}
      </text>
      <text>
        Found {props.state.found} of {props.state.total} · {props.state.hatches} hatches
      </text>
      <text fg="#6fd3f2">
        {rank().name} · Lv. {rank().level}
        {rank().nextName === null ? '' : ` · ${rank().toNext} to ${rank().nextName}`}
      </text>
      <Show when={props.state.keepsake}>
        {(keepsake: () => KeepsakeView) => (
          <box flexDirection="column">
            <text fg="#ffd66b">Keepsake egg</text>
            <text>
              {keepsake().chosen === null ? 'Pick one: /pets keep' : 'Chosen. Fill the egg to hatch it.'}
            </text>
            <For each={keepsake().options}>
              {(option, index) => (
                <text>
                  {keepsake().chosen === option.id ? '[x]' : '[ ]'} {index() + 1}. {RARITY_LABELS[option.rarity]} ·{' '}
                  {option.affinity}
                  {option.stars > 0 ? ` ${starsOf(option.stars, props.state.options.glyphs)}` : ''}
                </text>
              )}
            </For>
          </box>
        )}
      </Show>
      <Show when={props.state.visitor}>
        {(guest: () => VisitorView) => (
          <box flexDirection="column">
            <text fg="#ffd66b">
              {guest().glyph} {guest().title}
            </text>
            <text>
              {RARITY_LABELS[guest().rarity]} · {guest().affinity}
              {guest().stageLabel === '' ? '' : ` · ${guest().stageLabel}`}{' '}
              {starsOf(guest().stars, props.state.options.glyphs)}
            </text>
            <text>
              Visiting{guest().project === null ? '' : ` from ${guest().project}`}
              {guest().hatches > 0 ? ` · ${guest().hatches} hatches` : ''}
            </text>
            <text>{guest().flavor}</text>
            <text>not part of your guide · /pets visit clears</text>
          </box>
        )}
      </Show>
      <text>Next: {props.state.goal ?? 'Field guide complete'}</text>
    </box>
  )
}

function GuideTab(props: { state: VibePetsState }) {
  const active = props.state.options.glyphs === 'ascii' ? ' <- active' : ' ← active'
  const mark = props.state.options.glyphs === 'ascii' ? '+' : '✓'

  return (
    <box flexDirection="column">
      <text>
        Found {props.state.found} / {props.state.total}{' '}
        {barOf(props.state.found / props.state.total, 12, props.state.options.glyphs)}
      </text>
      <box flexDirection="row">
        <text>Types  </text>
        <For each={props.state.types}>
          {entry => (
            <text fg={typeInkOf(entry.id)}>
              {entry.label}{entry.complete ? mark : ''}{'  '}
            </text>
          )}
        </For>
      </box>
      <text>duplicates grow them up</text>
      <For each={props.state.guide}>
        {entry => (
          <text fg={entry.owned ? inkOf(entry.rarity) : undefined}>
            {entry.owned ? entry.glyph : '?'} {entry.owned ? entry.name : '???'} {entry.affinity}{' '}
            {entry.owned ? starsOf(entry.stars, props.state.options.glyphs) : ''}
            {entry.owned ? stageMarkOf(entry.stars, props.state.options.glyphs === 'ascii') : ''}
            {entry.active ? active : ''}
          </text>
        )}
      </For>
      <text>/pets focus sets the active pet</text>
    </box>
  )
}

function LogTab(props: { state: VibePetsState }) {
  return (
    <box flexDirection="column">
      <Show when={props.state.log.length > 0} fallback={<text>No deeds yet.</text>}>
        <For each={props.state.log}>{entry => <text>{entry.text}</text>}</For>
      </Show>
    </box>
  )
}

function CardTab(props: { card: VibePetsCard | null; loading: boolean }) {
  return (
    <box flexDirection="column">
      <Show when={props.card} fallback={<text>{props.loading ? 'Drawing the card…' : 'Run /card to draw the card.'}</text>}>
        {(card: () => VibePetsCard) => (
          <box flexDirection="column">
            <For each={card().card.split('\n')}>{line => <text>{line}</text>}</For>
            <text>{''}</text>
            <text>{card().footer}</text>
            {card().link === null ? null : (
              <text>
                {''}
                Share: {card().link}
              </text>
            )}
          </box>
        )}
      </Show>
    </box>
  )
}

function GuidePanel(props: {
  panel: PanelInput
  state: VibePetsState | null
  tab: PanelTab
  card: VibePetsCard | null
  cardLoading: boolean
}) {
  return (
    <Show when={props.panel.name === 'vibe-pets.guide'}>
      <box flexDirection="column">
        <Tabs tab={props.tab} />
        <Show when={props.state} fallback={<text>Loading Vibe Pets…</text>}>
          {(state: () => VibePetsState) => (
            <box flexDirection="column">
              <Show when={props.tab === 'familiar'}>
                <FamiliarTab state={state()} />
              </Show>
              <Show when={props.tab === 'guide'}>
                <GuideTab state={state()} />
              </Show>
              <Show when={props.tab === 'log'}>
                <LogTab state={state()} />
              </Show>
              <Show when={props.tab === 'card'}>
                <CardTab card={props.card} loading={props.cardLoading} />
              </Show>
            </box>
          )}
        </Show>
        <text>
          {props.state?.options.glyphs === 'ascii'
            ? '/pets | /card | Esc closes'
            : '/pets · /card · Esc closes'}
        </text>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: 'vibe-pets.tui',
  setup(context) {
    const [state, setState] = createSignal<VibePetsState | null>(null)
    const [tab, setTab] = createSignal<PanelTab>('familiar')
    const [card, setCard] = createSignal<VibePetsCard | null>(null)
    const [isLoadingCard, setLoadingCard] = createSignal(false)
    const [ceremony, setCeremony] = createSignal<HatchView | null>(null)
    const [gain, setGain] = createSignal<{ label: string; kind: string } | null>(null)
    const pets = context.client.rpc(VibePetsRpc) as unknown as PetsClient

    let retryTimer: ReturnType<typeof setTimeout> | undefined
    let ceremonyTimer: ReturnType<typeof setTimeout> | undefined
    let gainTimer: ReturnType<typeof setTimeout> | undefined
    let retries = 0

    const loadCard = async (): Promise<VibePetsCard | null> => {
      setLoadingCard(true)

      try {
        const next = await pets.card({})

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
        .getState({})
        .then(next => {
          retries = 0

          if (retryTimer !== undefined) {
            clearTimeout(retryTimer)
            retryTimer = undefined
          }

          setState(next)
        })
        .catch(() => {
          // The TUI can mount before the server plugin answers.
          if (retryTimer !== undefined || retries >= 30) return

          retries += 1
          retryTimer = setTimeout(() => {
            retryTimer = undefined
            refresh()
          }, 1000)
        })
    }

    const open = (next: PanelTab, isFresh = true): void => {
      setTab(next)

      if (state() === null) refresh()
      if (next === 'card' && isFresh) void loadCard()

      if (!context.ui.panel.open('vibe-pets.guide')) {
        context.ui.toast.show({ message: 'Open a session first.', variant: 'info' })
      }
    }

    /** Picks the pet the band and the guide show, from the pets already found. */
    const chooseFamiliar = async (): Promise<void> => {
      const current = state()

      if (current === null) {
        context.ui.toast.show({ message: 'Vibe Pets is still loading', variant: 'warning' })

        return
      }

      const owned = current.guide.filter(entry => entry.owned)

      if (owned.length === 0) {
        context.ui.toast.show({ message: 'No pets yet. Work fills the egg.', variant: 'info' })

        return
      }

      const choice = await context.ui.dialog.select({
        title: `Vibe Pets${separatorOf(current)}choose your pet`,
        placeholder: 'Search found pets',
        current: current.familiar?.id,
        options: owned.map(entry => ({
          title: entry.name,
          value: entry.id,
          description: `${RARITY_LABELS[entry.rarity]}${separatorOf(current)}${entry.affinity}${separatorOf(current)}${starsOf(entry.stars, current.options.glyphs)}`,
        })),
        search: (query, options) => {
          const wanted = query.trim().toLowerCase()

          return wanted === ''
            ? options
            : options.filter(option => option.title.toLowerCase().includes(wanted))
        },
      })

      if (choice === undefined) return

      try {
        await pets.focus({ speciesID: choice })
        refresh()
        open('guide')
      } catch {
        context.ui.toast.show({ message: 'Could not change the pet', variant: 'error' })
      }
    }

    /** Names the active pet. An empty name clears it and shows the species name again. */
    const nameFamiliar = async (nickname: string): Promise<void> => {
      const current = state()

      if (current === null) {
        context.ui.toast.show({ message: 'Vibe Pets is still loading', variant: 'warning' })

        return
      }

      if (current.familiar === null) {
        context.ui.toast.show({ message: 'No pet yet. Work fills the egg.', variant: 'info' })

        return
      }

      try {
        await pets.rename({ nickname })
        refresh()
        context.ui.toast.show({
          message: nickname.trim() === '' ? 'Name cleared' : `Named ${nickname.trim()}`,
          variant: 'success',
        })
      } catch {
        context.ui.toast.show({ message: 'Could not name the pet', variant: 'error' })
      }
    }

    /** Picks one of the rank-up keepsake eggs, or explains that none is waiting. */
    const chooseKeepsake = async (): Promise<void> => {
      const current = state()

      if (current === null) {
        context.ui.toast.show({ message: 'Vibe Pets is still loading', variant: 'warning' })

        return
      }

      if (current.keepsake === null) {
        context.ui.toast.show({ message: 'No keepsake egg yet. It arrives at a rank-up.', variant: 'info' })

        return
      }

      const choice = await context.ui.dialog.select({
        title: `Vibe Pets${separatorOf(current)}keepsake egg`,
        placeholder: 'Pick one for the next hatch',
        current: current.keepsake.chosen ?? undefined,
        options: current.keepsake.options.map((option, index) => ({
          title: `${index + 1}. ${RARITY_LABELS[option.rarity]}${separatorOf(current)}${option.affinity}${
            option.stars > 0 ? ` ${starsOf(option.stars, current.options.glyphs)}` : ''
          }`,
          value: option.id,
          description: option.stars > 0 ? 'another star' : 'a new pet',
        })),
      })

      if (choice === undefined) return

      try {
        await pets.keepsake({ speciesID: choice })
        refresh()
        context.ui.toast.show({ message: 'Keepsake chosen', variant: 'success' })
      } catch {
        context.ui.toast.show({ message: 'Could not choose the keepsake', variant: 'error' })
      }
    }

    /** Loads a postcard as a session visitor. An empty code clears it. */
    const visitPostcard = async (code: string): Promise<void> => {
      const trimmed = code.trim()
      const card = trimmed === '' ? null : decodePostcard(trimmed)

      if (trimmed !== '' && card === null) {
        context.ui.toast.show({ message: 'That postcard did not decode', variant: 'error' })

        return
      }

      try {
        await pets.visit({ code: trimmed })
        refresh()
        context.ui.toast.show({
          message: trimmed === '' ? 'Visitor cleared' : `${card?.t ?? 'A pet'} is visiting`,
          variant: 'success',
        })
      } catch {
        context.ui.toast.show({ message: 'Could not load the postcard', variant: 'error' })
      }
    }

    const offChanged = pets.events.on('changed', refresh)
    const offActed = pets.events.on('acted', event => {
      const label = typeof event.data?.label === 'string' ? event.data.label : ''
      const kind = typeof event.data?.kind === 'string' ? event.data.kind : ''

      if (label === '') return

      if (gainTimer !== undefined) clearTimeout(gainTimer)

      setGain({ label, kind })
      gainTimer = setTimeout(() => {
        gainTimer = undefined
        setGain(null)
      }, 2500)
    })
    const offHatched = pets.events.on('hatched', event => {
      const data = event.data ?? {}
      const name = String(data.name ?? 'A pet')
      const label = String(data.label ?? `${name} hatched!`)
      const rank = typeof data.rank === 'string' ? data.rank : ''
      const level = typeof data.level === 'number' ? data.level : 0
      const isRankUp = data.isRankUp === true
      const completedType = typeof data.completedType === 'string' ? data.completedType : ''
      const isKeepsake = data.isKeepsake === true
      const hasKeepsake = data.hasKeepsake === true

      if (typeof data.id === 'string' && data.id !== '') {
        if (ceremonyTimer !== undefined) clearTimeout(ceremonyTimer)

        setCeremony({
          id: data.id,
          isNew: data.isNew === true,
          label,
          name,
          rarity: typeof data.rarity === 'string' ? data.rarity : 'common',
          stars: typeof data.stars === 'number' ? data.stars : 1,
          rank,
          level,
          isRankUp,
          isKeepsake,
          isEvolution: data.isEvolution === true,
        })
        ceremonyTimer = setTimeout(() => {
          ceremonyTimer = undefined
          setCeremony(null)
        }, 6000)
      }

      const notices = [
        isRankUp ? `Promoted to ${rank}${level > 0 ? ` · Lv. ${level}` : ''}` : '',
        isRankUp && hasKeepsake ? 'Keepsake egg ready' : '',
        completedType === '' ? '' : `${completedType} collection complete`,
      ].filter(notice => notice !== '')

      if (notices.length > 0) {
        context.ui.toast.show({
          title: 'Vibe Pets',
          message: notices.join(' · '),
          variant: 'success',
        })
      }
    })

    const disposeBand = context.ui.slot({
      append: 'session.composer.top',
      render: () => <Band state={state()} ceremony={ceremony()} gain={gain()} />,
    })

    const disposePanel = context.ui.slot({
      append: 'session.panel',
      render: panel => (
        <GuidePanel
          panel={panel as PanelInput}
          state={state()}
          tab={tab()}
          card={card()}
          cardLoading={isLoadingCard()}
        />
      ),
    })

    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        {
          id: 'vibe-pets.open',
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

            if (word === 'keep' || word === 'keepsake') return chooseKeepsake()

            if (word === 'visit') {
              void visitPostcard(words.slice(1).join(' '))

              return
            }

            if (word === 'focus') return chooseFamiliar()

            open(tabOf(input))
          },
        },
        {
          id: 'vibe-pets.card',
          title: 'Show the Vibe Pets card',
          group: 'Vibe Pets',
          slash: { name: 'card', arguments: true },
          run: async input => {
            const next = await loadCard()

            if (next === null) {
              context.ui.toast.show({ message: 'Vibe Pets is still loading', variant: 'warning' })

              return
            }

            if ((input ?? '').toLowerCase().includes('--footer')) {
              context.ui.toast.show({ message: next.footer, variant: 'info', duration: 10_000 })
            } else {
              open('card', false)
            }
          },
        },
      ],
    }))

    refresh()

    return () => {
      offChanged()
      offActed()
      offHatched()
      disposeBand()
      disposePanel()

      if (retryTimer !== undefined) {
        clearTimeout(retryTimer)
        retryTimer = undefined
      }

      if (ceremonyTimer !== undefined) {
        clearTimeout(ceremonyTimer)
        ceremonyTimer = undefined
      }

      if (gainTimer !== undefined) {
        clearTimeout(gainTimer)
        gainTimer = undefined
      }
    }
  },
})
