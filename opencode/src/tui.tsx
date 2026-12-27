/** @jsxImportSource @opentui/solid */
import { Show, createSignal } from 'solid-js'

import { Plugin } from '@opencode/plugin/tui'

import { charmAbilityTextOf, charmBoonTextOf } from '../../plugins/side-quest/hooks/pets/abilities'
import { MAX_QUEUED_TURNS, bossDisplayNameOf, bossGlyph, bossMilestoneOf, hitsLeftOf } from '../../plugins/side-quest/hooks/pets/boss'
import { spinPreviewTextOf, winPreviewTextOf, winPercentOf } from '../../plugins/side-quest/hooks/pets/engine'
import { fightLineTextOf, spinHistoryLineTextOf, spinHistoryOf } from '../../plugins/side-quest/hooks/pets/fight'
import { chanceText, charmChangeOf, styleLabelOf } from '../../plugins/side-quest/hooks/pets/loot'
import { momentTextOf, momentToneOf } from '../../plugins/side-quest/hooks/pets/moments'
import { PET_STAGE_ASCII, evolveBonusPercentOf, evolutionMarkOf, nextStageAt } from '../../plugins/side-quest/hooks/pets/pet'
import { barOf } from '../../plugins/side-quest/hooks/pets/text'
import { charmDetailText, charmSummaryText } from '../../plugins/side-quest/hooks/pets/trophy'
import type { Moment } from '../../plugins/side-quest/hooks/pets/types'
import { SideQuestRpc, type CharmView, type DuelReply, type PetCard, type PetState } from './rpc'

type PanelInput = {
  readonly name: string
  readonly sessionID: string
  readonly width: number
  close?(): void
}

type PetClient = {
  getState(input: Record<string, never>): Promise<PetState>
  equip(input: Record<string, never>): Promise<unknown>
  fuse(input: Record<string, never>): Promise<unknown>
  redraw(input: Record<string, never>): Promise<unknown>
  evolve(input: Record<string, never>): Promise<unknown>
  pet(input: { species: string }): Promise<unknown>
  name(input: { name: string }): Promise<unknown>
  card(input: Record<string, never>): Promise<PetCard>
  duel(input: { code: string }): Promise<DuelReply>
  events: { on(name: 'changed', handler: () => void): () => void }
}

function barOfState(state: PetState): string {
  return barOf(state.pet.xp / state.pet.threshold, 8, state.options.glyphs === 'ascii')
}

function bossBarOf(state: PetState): string {
  return barOf(state.boss.hp / state.boss.maxHp, 10, state.options.glyphs === 'ascii')
}

function hitsLeftFor(state: PetState): number {
  return hitsLeftOf(state.boss.hp, state.pet.power)
}

function hitsTextFor(state: PetState): string {
  const hits = hitsLeftFor(state)

  return hits === 1 ? '1 hit left · FINISH IT' : `${hits} hits left`
}

function petMark(state: PetState): string {
  if (state.options.glyphs === 'ascii') {
    return `${state.pet.species.slice(0, 1).toUpperCase()}${PET_STAGE_ASCII[state.pet.stage] ?? ''}${evolutionMarkOf(state.pet.evolutions, true)}`
  }

  return state.pet.glyph
}

function petTitleOf(state: PetState): string {
  const label = state.pet.species.slice(0, 1).toUpperCase() + state.pet.species.slice(1)

  return state.pet.name === '' ? label : `${state.pet.name} the ${label}`
}

function fightLineOf(state: PetState, strike: NonNullable<PetState['lastStrike']>, prefix = ''): string {
  return fightLineTextOf(strike, {
    ascii: state.options.glyphs === 'ascii',
    level: state.pet.level,
    prefix,
  })
}

const STAGE_FG: Record<string, string> = {
  baby: '#f4eef8',
  young: '#8ee6a8',
  adult: '#8fc7ff',
  elder: '#ffd66b',
}

const RARITY_FG: Record<string, string> = {
  common: '#a89bb8',
  rare: '#8fc7ff',
  epic: '#c6a8ff',
  mythic: '#ffd66b',
}

function stageFg(stage: string): string {
  return STAGE_FG[stage] ?? '#f4eef8'
}

function rarityFg(rarity: string | undefined): string {
  return RARITY_FG[rarity ?? ''] ?? '#a89bb8'
}

function momentFg(moment: Moment): string {
  const tone = momentToneOf(moment)

  if (tone === 'success') return '#8ee6a8'
  if (tone === 'warning') return '#ffd66b'
  if (tone === 'suggestion') return '#8fc7ff'

  return '#f4eef8'
}

function verdictFg(drop: CharmView, equipped: CharmView | null): string {
  const change = charmChangeOf(drop, equipped)

  if (change.verdict === 'first') return '#ffd66b'
  if (change.abilityChange !== null || change.boonChange !== null) return '#8fc7ff'
  if (change.verdict === 'upgrade') return '#8ee6a8'
  if (change.verdict === 'sidegrade') return '#8fc7ff'

  return '#a89bb8'
}

function queuedHelpTextOf(count: number): string {
  const full = count >= MAX_QUEUED_TURNS ? ' (full)' : ''

  return `${count} work turn${count === 1 ? '' : 's'} waiting${full} · equip or fuse the charm to play ${count === 1 ? 'it' : 'them'}`
}

function oldFuseNoteOf(state: PetState): string {
  return state.charm === null ? '' : ` · EQUIP FUSES OLD +${state.charm.fuse}`
}

function equipOldHelpOf(state: PetState): string {
  return state.charm === null ? '' : ` · Equip also fuses your old charm for +${state.charm.fuse} power`
}

function bossLineOf(state: PetState): string {
  const sigil = bossGlyph(state.boss.name, state.options.glyphs === 'ascii')
  const rank = state.boss.champion ? ' · CHAMPION' : state.boss.elite ? ' · ELITE' : ''
  const cycle = state.boss.cycle > 1 ? ` · Cycle ${state.boss.cycle}` : ''

  return `${sigil} Boss ${state.boss.depth}${rank} · ${bossDisplayNameOf(state.boss.depth)}${state.boss.retry ? ' · REMATCH' : ''}${cycle}`
}

function dropChangeLine(drop: NonNullable<PetState['drop']>, equipped: CharmView | null): string {
  const change = charmChangeOf(drop, equipped)
  const parts = [change.deltaText, change.abilityChange, change.boonChange]
    .filter((part): part is string => part !== null && part !== '')

  return `${change.label}${parts.length === 0 ? '' : ` · ${parts.join(' · ')}`}`
}

function Band(props: { state: PetState | null }) {
  return (
    <box flexDirection="column">
      <Show when={props.state}>
        {(state: () => PetState) => (
          <>
            <Show when={state().greeting}>
              {(greeting: () => string) => <text fg="#8fc7ff">{greeting()}</text>}
            </Show>
            <Show when={state().pet.canChangeSpecies}>
              <text fg="#ffd66b">Welcome! Pick Cat, Fox or Owl and name your pet in /pets · first fight is a warm-up win.</text>
            </Show>
            <Show when={state().lastStrike}>
              {(strike: () => NonNullable<PetState['lastStrike']>) => (
                <>
                  <Show when={strike().moment}>
                    {(moment: () => NonNullable<NonNullable<PetState['lastStrike']>['moment']>) => (
                      <text fg={momentFg(moment())}>{momentTextOf(moment())}</text>
                    )}
                  </Show>
                  <text fg={strike().killed ? '#8ee6a8' : strike().escaped ? '#ffd66b' : '#f4eef8'}>
                    {fightLineOf(state(), strike())}
                  </text>
                </>
              )}
            </Show>
            <text fg={state().boss.champion || state().boss.elite || hitsLeftFor(state()) === 1 ? '#ffd66b' : '#a89bb8'}>
              {`${bossLineOf(state())} · ${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp} · win ${winPercentOf(state().winChance)}% · ${hitsTextFor(state())} · ${Math.max(0, state().boss.limit - state().boss.hits)} spins left`}
            </text>
            <Show when={state().drop}>
              {(drop: () => NonNullable<PetState['drop']>) => (
                <>
                  <text fg={rarityFg(drop().rarity)}>{`◆ New ${drop().rarity.toUpperCase()} charm${drop().tier > 1 ? ` · cycle ${drop().tier}` : ''} · ${drop().name}`}</text>
                  <text fg={verdictFg(drop(), state().charm)}>{`${dropChangeLine(drop(), state().charm)} · FUSE +${drop().fuse}${oldFuseNoteOf(state())}`}</text>
                  <text fg="#8fc7ff">{`${charmAbilityTextOf(drop())}${drop().boon === null ? '' : ` · ${charmBoonTextOf(drop())} boon`} · ${styleLabelOf(drop().style)} symbol · ${drop().effect} · ${chanceText(drop().dropChance)}`}</text>
                  <Show when={state().spinPreview}>
                    {(preview: () => NonNullable<PetState['spinPreview']>) => <text fg="#8ee6a8">{spinPreviewTextOf(preview())}</text>}
                  </Show>
                  <Show when={state().winPreview}>
                    {(preview: () => NonNullable<PetState['winPreview']>) => <text fg="#8ee6a8">{winPreviewTextOf(preview())}</text>}
                  </Show>
                  <Show when={drop().redrawn === true}>
                    <text fg="#a89bb8">Redraw used on this charm.</text>
                  </Show>
                </>
              )}
            </Show>
            <Show when={state().queuedTurns > 0}>
              <text fg="#ffd66b">{queuedHelpTextOf(state().queuedTurns)}</text>
            </Show>
            <Show when={state().drop}>
              <text fg="#ffd66b">{state().drop?.redrawn === true ? 'Charm ready · /pets equip or fuse' : 'Charm ready · /pets equip, fuse or redraw'}</text>
            </Show>
            <Show when={state().pet.canEvolve}>
              <text fg="#ffd66b">{'★ Evolve ready · resets to Lv.1 · +10% damage forever · /pets evolve'}</text>
            </Show>
            <text fg={stageFg(state().pet.stage)}>
              {`${petMark(state())} ${petTitleOf(state())} · ${state().pet.stage} · Lv.${state().pet.level} · power ${state().pet.power}${state().pet.evolutions > 0 ? ` · Evolve ${state().pet.evolutions} (+${evolveBonusPercentOf(state().pet.evolutions)}% damage)` : ''} · ${barOfState(state())} ${state().pet.xp}/${state().pet.threshold}`}
            </text>
          </>
        )}
      </Show>
    </box>
  )
}

function PetPanel(props: { panel: PanelInput; state: PetState | null }) {
  const milestoneOf = (state: PetState): string | null => bossMilestoneOf(state.boss.depth, state.boss.champion)

  return (
    <Show when={props.panel.name === 'side-quest.guide'}>
      <box flexDirection="column">
        <text fg="#ffd66b">Side Quest</text>
        <Show when={props.state} fallback={<text>Loading Side Quest.</text>}>
          {(state: () => PetState) => (
            <>
              <Show when={state().greeting}>
                {(greeting: () => string) => <text fg="#8fc7ff">{greeting()}</text>}
              </Show>
              <text fg={stageFg(state().pet.stage)}>
                {`${petMark(state())} ${petTitleOf(state())} · ${state().pet.stage} · Lv.${state().pet.level} · power ${state().pet.power}`}
              </text>
              <text>{`${barOfState(state())} ${state().pet.xp}/${state().pet.threshold} XP`}</text>
              <Show when={state().pet.evolvedPower > 0 || state().pet.keepsakes > 0}>
                <text fg="#ffd66b">
                  {[
                    state().pet.evolvedPower > 0 ? `Evolved +${state().pet.evolvedPower}` : '',
                    state().pet.keepsakes > 0 ? `Fused +${state().pet.keepsakes}` : '',
                  ].filter(Boolean).join(' · ')}
                </text>
              </Show>
              <text fg={state().pet.canEvolve || state().pet.evolutions > 0 ? '#ffd66b' : '#a89bb8'}>
                {`Evolve ${state().pet.evolutions} · +${evolveBonusPercentOf(state().pet.evolutions)}% damage · ${state().pet.canEvolve
                  ? 'ready: /pets evolve (back to Lv.1, +10% forever)'
                  : nextStageAt(state().pet.level) === null
                    ? 'equip or fuse the waiting charm first'
                    : `next form at Lv.${nextStageAt(state().pet.level)}`}`}
              </text>
              <Show when={state().pet.canChangeSpecies}>
                <text fg="#ffd66b">Welcome! Choose your companion.</text>
                <text fg="#ffd66b">{'/pets pet cat|fox|owl · /pets name Mochi'}</text>
                <text fg="#8fc7ff">First fight is a warm-up win with a rare or better charm.</text>
              </Show>
              <Show when={state().mood}>
                {(mood: () => string) => <text fg="#8fc7ff">{mood()}</text>}
              </Show>
              <text fg={state().boss.champion || state().boss.elite ? '#ffd66b' : '#f4eef8'}>{bossLineOf(state())}</text>
              <text fg="#a89bb8">{state().boss.intro}</text>
              <text fg={state().boss.champion ? '#ffd66b' : '#8fc7ff'}>{`${state().boss.trait.name} · ${state().boss.trait.rule}${state().boss.retry ? ' (rematch +2 spins)' : ''}`}</text>
              <text>{`${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp} · win ${winPercentOf(state().winChance)}% · ${hitsTextFor(state())} · ${Math.max(0, state().boss.limit - state().boss.hits)} spins left`}</text>
              <Show when={state().pet.record.streak >= 2}>
                <text fg="#ffd66b">{`WIN STREAK ×${state().pet.record.streak} · best ${state().pet.record.bestStreak}`}</text>
              </Show>
              <Show when={milestoneOf(state())}>
                {(line: () => string) => <text fg={state().boss.champion ? '#ffd66b' : '#8fc7ff'}>{line()}</text>}
              </Show>
              <text fg={rarityFg(state().charm?.rarity)}>
                {charmSummaryText(state().charm, state().options.glyphs === 'ascii')}
              </text>
              <Show when={state().lastStrike}>
                {(strike: () => NonNullable<PetState['lastStrike']>) => (
                  <>
                    <Show when={strike().moment}>
                      {(moment: () => NonNullable<NonNullable<PetState['lastStrike']>['moment']>) => (
                        <text fg={momentFg(moment())}>{momentTextOf(moment())}</text>
                      )}
                    </Show>
                    <text fg={strike().killed ? '#8ee6a8' : strike().escaped ? '#ffd66b' : '#a89bb8'}>
                      {fightLineOf(state(), strike(), 'Last: ')}
                    </text>
                    <Show when={strike().rounds.length > 0}>
                      <box flexDirection="column">
                        <text fg="#9386a5">{`Slots · ${strike().rounds.length} spin${strike().rounds.length === 1 ? '' : 's'}`}</text>
                        {spinHistoryOf(strike(), state().options.glyphs === 'ascii').map(line => (
                          <text fg={line.triple ? '#ffd66b' : line.hit ? '#f4eef8' : '#6f6382'}>
                            {spinHistoryLineTextOf(line)}
                          </text>
                        ))}
                      </box>
                    </Show>
                  </>
                )}
              </Show>
              <Show when={state().drop}>
                {(drop: () => NonNullable<PetState['drop']>) => (
                  <box flexDirection="column">
                    <text fg={rarityFg(drop().rarity)}>{`New ${drop().rarity} charm${drop().tier > 1 ? ` · cycle ${drop().tier}` : ''} · ${drop().name}`}</text>
                    <text fg={verdictFg(drop(), state().charm)}>{dropChangeLine(drop(), state().charm)}</text>
                    <text fg="#8fc7ff">{`Fuse for +${drop().fuse} permanent power${equipOldHelpOf(state())}`}</text>
                    <Show when={state().spinPreview}>
                      {(preview: () => NonNullable<PetState['spinPreview']>) => <text fg="#8ee6a8">{spinPreviewTextOf(preview())}</text>}
                    </Show>
                    <Show when={state().winPreview}>
                      {(preview: () => NonNullable<PetState['winPreview']>) => <text fg="#8ee6a8">{winPreviewTextOf(preview())}</text>}
                    </Show>
                    <text>{drop().redrawn === true ? '/pets equip or /pets fuse' : '/pets equip, /pets fuse or /pets redraw'}</text>
                    <text fg="#a89bb8">{drop().redrawn === true ? 'Redraw used on this charm.' : 'Redraw swaps it for a new charm of the same rarity, once.'}</text>
                    <text fg={rarityFg(drop().rarity)}>
                      {charmDetailText(drop(), state().options.glyphs === 'ascii')}
                    </text>
                    <Show when={state().queuedTurns > 0}>
                      <text fg="#ffd66b">{queuedHelpTextOf(state().queuedTurns)}</text>
                    </Show>
                  </box>
                )}
              </Show>
              <Show when={state().drop === null}>
                <text>Work: edits 1 · failed tests 1 · passing tests 2 · commits/deletes 3 (cap 6).</text>
                <text>{'One slot · fuse for permanent power · Evolve at Lv.15 (+10% forever) · naps +1 XP/hour'}</text>
              </Show>
            </>
          )}
        </Show>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: 'side-quest.tui',
  setup(context) {
    const [state, setState] = createSignal<PetState | null>(null)
    const pets = context.client.rpc(SideQuestRpc) as unknown as PetClient

    const refresh = async (): Promise<void> => {
      try {
        setState(await pets.getState({}))
      } catch {
        // A closing session can refuse; the last state stays.
      }
    }

    const open = (): void => {
      void refresh()

      if (!context.ui.panel.open('side-quest.guide')) {
        context.ui.toast.show({ message: 'Open a session first.', variant: 'info' })
      }
    }

    const equip = async (): Promise<void> => {
      try {
        await pets.equip({})
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not equip the charm.', variant: 'error' })
      }
    }

    const fuse = async (): Promise<void> => {
      try {
        await pets.fuse({})
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not fuse the charm.', variant: 'error' })
      }
    }

    const redraw = async (): Promise<void> => {
      const current = state()

      if (current !== null && current.drop !== null && current.drop.redrawn) {
        context.ui.toast.show({ message: 'This charm was already redrawn.', variant: 'info' })

        return
      }

      try {
        await pets.redraw({})
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not redraw the charm.', variant: 'error' })
      }
    }

    const evolve = async (): Promise<void> => {
      const current = state()

      if (current !== null && !current.pet.canEvolve) {
        context.ui.toast.show({
          message: current.drop !== null ? 'Equip or fuse the waiting charm first.' : 'You can Evolve at Elder Lv.15.',
          variant: 'info',
        })

        return
      }

      try {
        await pets.evolve({})
        await refresh()
        const next = state()
        context.ui.toast.show({
          message: next === null ? 'Evolved.' : `★ Evolved · Star ${next.pet.evolutions} · +${evolveBonusPercentOf(next.pet.evolutions)}% damage.`,
          variant: 'info',
        })
      } catch {
        context.ui.toast.show({ message: 'Could not evolve the pet.', variant: 'error' })
      }
    }

    const setPet = async (species: string): Promise<void> => {
      const current = state()

      if (current !== null && !current.pet.canChangeSpecies) {
        context.ui.toast.show({ message: 'The look is set once work begins.', variant: 'info' })

        return
      }

      try {
        await pets.pet({ species })
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not change the pet.', variant: 'error' })
      }
    }

    const setName = async (name: string): Promise<void> => {
      try {
        await pets.name({ name })
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not name the pet.', variant: 'error' })
      }
    }

    const showCard = async (footer: boolean, link: boolean): Promise<void> => {
      try {
        const next = await pets.card({})
        const text = link ? (next.link ?? next.card) : footer ? next.footer : next.card
        context.ui.toast.show({ message: text, variant: 'info', duration: 15_000 })
      } catch {
        context.ui.toast.show({ message: 'Could not load the card.', variant: 'error' })
      }
    }

    const runDuel = async (code: string): Promise<void> => {
      try {
        const reply = await pets.duel({ code })
        const message = reply.ok
          ? (reply.link === null ? reply.text : `${reply.text}\n${reply.link}`)
          : reply.text

        context.ui.toast.show({
          message,
          variant: reply.ok ? 'info' : 'error',
          duration: 15_000,
        })
      } catch {
        context.ui.toast.show({ message: 'Could not run the duel.', variant: 'error' })
      }
    }

    const offChanged = pets.events.on('changed', () => {
      void refresh()
    })

    const disposeBand = context.ui.slot({
      append: 'session.composer.top',
      render: () => <Band state={state()} />,
    })

    const disposePanel = context.ui.slot({
      append: 'session.panel',
      render: panel => <PetPanel panel={panel as PanelInput} state={state()} />,
    })

    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        {
          id: 'side-quest.open',
          title: 'Open Side Quest',
          group: 'Side Quest',
          suggested: true,
          slash: { name: 'pets', arguments: true },
          run: input => {
            const words = (input ?? '').trim().split(/\s+/).filter(word => word !== '')
            const verb = (words[0] ?? '').toLowerCase()
            const word = (words[1] ?? '').toLowerCase()
            const rest = words.slice(1).join(' ').trim()

            if (verb === 'duel') {
              void runDuel(rest)

              return
            }

            if (verb === 'equip') {
              void equip()

              return
            }

            if (verb === 'fuse') {
              void fuse()

              return
            }

            if (verb === 'redraw') {
              void redraw()

              return
            }

            if (verb === 'evolve') {
              void evolve()

              return
            }

            if (verb === 'pet') {
              const species = ['cat', 'fox', 'owl'].find(name => name === word)

              if (species === undefined) {
                context.ui.toast.show({ message: 'Pick cat, fox or owl.', variant: 'info' })

                return
              }

              void setPet(species)

              return
            }

            if (verb === 'name') {
              const name = words.slice(1).join(' ')

              if (name === '') {
                context.ui.toast.show({ message: 'Name your pet: /pets name <name>', variant: 'info' })

                return
              }

              void setName(name)

              return
            }

            open()
          },
        },
        {
          id: 'side-quest.card',
          title: 'Show the Side Quest card',
          group: 'Side Quest',
          slash: { name: 'card', arguments: true },
          run: async input => {
            const args = (input ?? '').toLowerCase()
            await showCard(args.includes('--footer'), args.includes('--link'))
          },
        },
      ],
    }))

    void refresh()

    return () => {
      offChanged()
      disposeBand()
      disposePanel()
    }
  },
})
