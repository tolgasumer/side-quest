/** @jsxImportSource @opentui/solid */
import { Show, createSignal } from 'solid-js'

import { Plugin } from '@opencode/plugin/tui'

import { chanceText, oneInText } from '../../plugins/vibe-guild/hooks/guild/loot'
import { reelText } from '../../plugins/vibe-guild/hooks/guild/reels'
import { barOf } from '../../plugins/vibe-guild/hooks/guild/text'
import { VibeGuildRpc, type GuildCard, type GuildState } from './rpc'

type PanelInput = {
  readonly name: string
  readonly sessionID: string
  readonly width: number
  close?(): void
}

type GuildClient = {
  getState(input: Record<string, never>): Promise<GuildState>
  equip(input: Record<string, never>): Promise<unknown>
  discard(input: Record<string, never>): Promise<unknown>
  pet(input: { species: string }): Promise<unknown>
  card(input: Record<string, never>): Promise<GuildCard>
  events: { on(name: 'changed', handler: () => void): () => void }
}

function barOfState(state: GuildState): string {
  return barOf(state.pet.xp / state.pet.threshold, 8, state.options.glyphs === 'ascii')
}

function bossBarOf(state: GuildState): string {
  return barOf(state.boss.hp / state.boss.maxHp, 10, state.options.glyphs === 'ascii')
}

function petMark(state: GuildState): string {
  return state.options.glyphs === 'ascii' ? state.pet.species.slice(0, 1).toUpperCase() : state.pet.glyph
}

function reelStripOf(state: GuildState, strike: NonNullable<GuildState['lastStrike']>): string {
  const strip = reelText(strike.style, strike.reels, state.options.glyphs === 'ascii')

  return state.options.glyphs === 'ascii' ? `[${strip}]` : `🎰${strip}`
}

function Band(props: { state: GuildState | null }) {
  return (
    <box flexDirection="column">
      <Show when={props.state}>
        {(state: () => GuildState) => (
          <>
            <Show when={state().lastStrike}>
              {(strike: () => NonNullable<GuildState['lastStrike']>) => (
                <text fg={strike().killed ? '#8ee6a8' : '#f4eef8'}>
                  {`HIT ${strike().damage} ${reelStripOf(state(), strike())}${strike().note === null ? '' : ` ${strike().note}`} · ${strike().killed ? 'BOSS DOWN' : `${strike().bossName} ${state().boss.hp}/${state().boss.maxHp}`} · +${strike().xp} XP${strike().leveled ? ` · LEVEL ${state().pet.level}` : ''}`}
                </text>
              )}
            </Show>
            <text fg={state().boss.elite ? '#ffd66b' : '#a89bb8'}>
              {`Boss ${state().boss.depth}${state().boss.elite ? ' ELITE' : ''} · ${state().boss.name} · ${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp}`}
            </text>
            <Show when={state().drop}>
              {(drop: () => NonNullable<GuildState['drop']>) => (
                <text fg="#ffd66b">{`New charm · ${drop().name} · ${drop().style} · ${drop().rarity} ${chanceText(drop().dropChance)}`}</text>
              )}
            </Show>
            <Show when={state().drop}>
              <text fg="#ffd66b">Charm ready · /guild equip or discard</text>
            </Show>
            <text>
              {`${petMark(state())} ${state().pet.species} · ${state().pet.stage} · Lv.${state().pet.level} · power ${state().pet.power} · ${barOfState(state())} ${state().pet.xp}/${state().pet.threshold}`}
            </text>
          </>
        )}
      </Show>
    </box>
  )
}

function GuildPanel(props: { panel: PanelInput; state: GuildState | null }) {
  return (
    <Show when={props.panel.name === 'vibe-guild.guide'}>
      <box flexDirection="column">
        <text fg="#ffd66b">Vibe Guild</text>
        <Show when={props.state} fallback={<text>Loading Vibe Guild.</text>}>
          {(state: () => GuildState) => (
            <>
              <text fg="#ffd66b">
                {`${petMark(state())} ${state().pet.species} · ${state().pet.stage} · Lv.${state().pet.level} · power ${state().pet.power}`}
              </text>
              <text>{`${barOfState(state())} ${state().pet.xp}/${state().pet.threshold} XP`}</text>
              <text fg={state().boss.elite ? '#ffd66b' : undefined}>
                {`Boss ${state().boss.depth}${state().boss.elite ? ' · ELITE' : ''} · ${state().boss.name}`}
              </text>
              <text>{`${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp}`}</text>
              <text>
                {state().charm === null
                  ? 'No charm equipped'
                  : `${state().charm?.name} · ${state().charm?.style} · ${state().charm?.effect}`}
              </text>
              <Show when={(state().charm?.dropChance ?? 0) > 0}>
                <text>{`${state().charm?.rarity} · rarity ${chanceText(state().charm?.dropChance ?? 0)} · ${oneInText(state().charm?.dropChance ?? 0)} drops`}</text>
              </Show>
              <Show when={state().lastStrike}>
                {(strike: () => NonNullable<GuildState['lastStrike']>) => (
                  <text fg={strike().killed ? '#8ee6a8' : '#a89bb8'}>
                    {`Last: HIT ${strike().damage} · ${reelStripOf(state(), strike())}${strike().note === null ? '' : ` ${strike().note}`} · ${strike().killed ? 'BOSS DOWN' : strike().bossName}`}
                  </text>
                )}
              </Show>
              <Show when={state().drop}>
                {(drop: () => NonNullable<GuildState['drop']>) => (
                  <box flexDirection="column">
                    <text fg="#ffd66b">{`New charm: ${drop().name}`}</text>
                    <text>{`${drop().rarity} · ${drop().style} · ${drop().effect}`}</text>
                    <text>{`Rarity ${chanceText(drop().dropChance)} · ${oneInText(drop().dropChance)} drops`}</text>
                    <text>/guild equip or /guild discard</text>
                  </box>
                )}
              </Show>
              <text>Work earns XP: edits 1 · failed tests 1 · passing tests 2 · commits and big deletes 3.</text>
              <text>One charm slot. Styles: heavy doubles a triple, precise rerolls a blank, wild starts with a hit.</text>
              <text>/guild pet cat | fox | owl changes the look.</text>
            </>
          )}
        </Show>
      </box>
    </Show>
  )
}

export default Plugin.define({
  id: 'vibe-guild.tui',
  setup(context) {
    const [state, setState] = createSignal<GuildState | null>(null)
    const guild = context.client.rpc(VibeGuildRpc) as unknown as GuildClient

    const refresh = async (): Promise<void> => {
      try {
        setState(await guild.getState({}))
      } catch {
        // A closing session can refuse; the last state stays.
      }
    }

    const open = (): void => {
      if (!context.ui.panel.open('vibe-guild.guide')) {
        context.ui.toast.show({ message: 'Open a session first.', variant: 'info' })
      }
    }

    const equip = async (): Promise<void> => {
      try {
        await guild.equip({})
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not equip the charm.', variant: 'error' })
      }
    }

    const discard = async (): Promise<void> => {
      try {
        await guild.discard({})
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not discard the charm.', variant: 'error' })
      }
    }

    const setPet = async (species: string): Promise<void> => {
      try {
        await guild.pet({ species })
        await refresh()
      } catch {
        context.ui.toast.show({ message: 'Could not change the pet.', variant: 'error' })
      }
    }

    const showCard = async (footer: boolean, link: boolean): Promise<void> => {
      try {
        const next = await guild.card({})
        const text = link ? (next.link ?? next.card) : footer ? next.footer : next.card
        context.ui.toast.show({ message: text, variant: 'info', duration: 15_000 })
      } catch {
        context.ui.toast.show({ message: 'Could not load the card.', variant: 'error' })
      }
    }

    const offChanged = guild.events.on('changed', () => {
      void refresh()
    })

    const disposeBand = context.ui.slot({
      append: 'session.composer.top',
      render: () => <Band state={state()} />,
    })

    const disposePanel = context.ui.slot({
      append: 'session.panel',
      render: panel => <GuildPanel panel={panel as PanelInput} state={state()} />,
    })

    context.keymap.layer(() => ({
      mode: 'global',
      commands: [
        {
          id: 'vibe-guild.open',
          title: 'Open Vibe Guild',
          group: 'Vibe Guild',
          suggested: true,
          slash: { name: 'guild', arguments: true },
          run: input => {
            const words = (input ?? '').trim().split(/\s+/).filter(word => word !== '')
            const verb = (words[0] ?? '').toLowerCase()
            const word = (words[1] ?? '').toLowerCase()

            if (verb === 'equip') {
              void equip()

              return
            }

            if (verb === 'discard') {
              void discard()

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

            open()
          },
        },
        {
          id: 'vibe-guild.card',
          title: 'Show the Vibe Guild card',
          group: 'Vibe Guild',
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
