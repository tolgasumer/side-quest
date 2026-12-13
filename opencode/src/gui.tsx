/** @jsxImportSource solid-js */
import { Show, createSignal } from 'solid-js'

import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'
import { Command, ComposerPill, Panel, Plugin } from '@opencode/plugin/gui'

import { chanceText, oneInText } from '../../plugins/vibe-guild/hooks/guild/loot'
import { reelText } from '../../plugins/vibe-guild/hooks/guild/reels'
import { barOf } from '../../plugins/vibe-guild/hooks/guild/text'
import { VibeGuildRpc, type GuildCard, type GuildState } from './rpc'

type GuildClient = {
  getState(input: Record<string, never>): Promise<GuildState>
  equip(input: Record<string, never>): Promise<unknown>
  discard(input: Record<string, never>): Promise<unknown>
  pet(input: { species: string }): Promise<unknown>
  card(input: Record<string, never>): Promise<GuildCard>
  events: { on(name: 'changed', handler: () => void): () => void }
}

const guildTab: HostPanelTab = {
  id: 'guild',
  title: 'Vibe Guild',
  closable: 'compact',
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

function buttonStyle(): Record<string, string> {
  return {
    background: 'rgba(255,255,255,.06)',
    color: 'inherit',
    border: '1px solid rgba(255,255,255,.14)',
    'border-radius': '999px',
    padding: '5px 11px',
    font: 'inherit',
    'font-size': '12px',
    cursor: 'pointer',
  }
}

function GuildPanel(props: {
  state: GuildState | null
  onEquip: () => void
  onDiscard: () => void
}) {
  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', gap: '6px', 'min-width': 0 }}>
      <strong style={{ 'font-size': '15px' }}>Vibe Guild</strong>
      <Show when={props.state} fallback={<span style={{ opacity: .6 }}>Loading Vibe Guild.</span>}>
        {(state: () => GuildState) => (
          <>
            <div style={{ color: '#ffd66b', 'font-weight': 700 }}>
              {`${petMark(state())} ${state().pet.species} · ${state().pet.stage} · Lv.${state().pet.level} · power ${state().pet.power}`}
            </div>
            <div style={{ opacity: .65, 'font-size': '12px' }}>
              {`${barOfState(state())} ${state().pet.xp}/${state().pet.threshold} XP`}
            </div>
            <div style={{ color: state().boss.elite ? '#ffd66b' : undefined, 'font-weight': 700, 'font-size': '13px' }}>
              {`Boss ${state().boss.depth}${state().boss.elite ? ' · ELITE' : ''} · ${state().boss.name}`}
            </div>
            <div style={{ opacity: .65, 'font-size': '12px' }}>
              {`${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp}`}
            </div>
            <div style={{ 'font-size': '12px' }}>
              {state().charm === null
                ? 'No charm equipped'
                : `${state().charm?.name} · ${state().charm?.style} · ${state().charm?.effect}`}
            </div>
            <Show when={(state().charm?.dropChance ?? 0) > 0}>
              <div style={{ opacity: .55, 'font-size': '11px' }}>
                {`${state().charm?.rarity} · rarity ${chanceText(state().charm?.dropChance ?? 0)} · ${oneInText(state().charm?.dropChance ?? 0)} drops`}
              </div>
            </Show>
            <Show when={state().lastStrike}>
              {(strike: () => NonNullable<GuildState['lastStrike']>) => (
                <div style={{ color: strike().killed ? '#8ee6a8' : '#a89bb8', 'font-size': '12px' }}>
                  {`Last: HIT ${strike().damage} · ${reelStripOf(state(), strike())}${strike().note === null ? '' : ` ${strike().note}`} · ${strike().killed ? 'BOSS DOWN' : strike().bossName} · +${strike().xp} XP`}
                </div>
              )}
            </Show>
            <Show when={state().drop}>
              {(drop: () => NonNullable<GuildState['drop']>) => (
                <div style={{ border: '1px solid rgba(255,214,107,.35)', 'border-radius': '10px', padding: '9px 10px', background: 'rgba(255,214,107,.06)' }}>
                  <div style={{ 'font-weight': 700 }}>{`New charm · ${drop().name}`}</div>
                  <div style={{ opacity: .7, 'font-size': '12px' }}>{`${drop().rarity} · ${drop().style} · ${drop().effect}`}</div>
                  <div style={{ opacity: .55, 'font-size': '11px' }}>{`Rarity ${chanceText(drop().dropChance)} · ${oneInText(drop().dropChance)} drops`}</div>
                  <div style={{ display: 'flex', gap: '7px', 'margin-top': '7px' }}>
                    <button type="button" style={buttonStyle()} onClick={props.onEquip}>Equip</button>
                    <button type="button" style={buttonStyle()} onClick={props.onDiscard}>Discard</button>
                  </div>
                </div>
              )}
            </Show>
            <div style={{ opacity: .5, 'font-size': '11px', 'line-height': 1.45 }}>
              Work earns XP: edits 1 · failed tests 1 · passing tests 2 · commits and big deletes 3. One charm slot. Styles: heavy doubles a triple, precise rerolls a blank, wild starts with a hit. /guild pet cat | fox | owl changes the look.
            </div>
          </>
        )}
      </Show>
    </div>
  )
}

export default Plugin.define({
  setup(ctx) {
    const [state, setState] = createSignal<GuildState | null>(null)
    const guild = ctx.client.rpc(VibeGuildRpc) as unknown as GuildClient

    const refresh = async (): Promise<void> => {
      try {
        setState(await guild.getState({}))
      } catch {
        // A closing session can refuse; the last state stays.
      }
    }

    const open = (): void => {
      const session = ctx.sessions.current()

      if (!session) {
        ctx.toast.show({ title: 'Vibe Guild', description: 'Open a session first', variant: 'default' })

        return
      }

      ctx.layout.open(`${ctx.id}:guild`, session)
    }

    const equip = async (): Promise<void> => {
      try {
        await guild.equip({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Guild', description: 'Could not equip the charm', variant: 'error' })
      }
    }

    const discard = async (): Promise<void> => {
      try {
        await guild.discard({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Guild', description: 'Could not discard the charm', variant: 'error' })
      }
    }

    const setPet = async (species: string): Promise<void> => {
      try {
        await guild.pet({ species })
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Guild', description: 'Could not change the pet', variant: 'error' })
      }
    }

    const showCard = async (footerOnly: boolean, linkOnly: boolean): Promise<void> => {
      try {
        const next = await guild.card({})
        const text = linkOnly ? (next.link ?? next.card) : footerOnly ? next.footer : next.card
        await ctx.system.copy(text)
        ctx.toast.show({
          title: 'Vibe Guild',
          description: linkOnly ? 'Link copied' : footerOnly ? 'Footer copied' : 'Card copied',
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Vibe Guild', description: 'Could not copy the card', variant: 'error' })
      }
    }

    ctx.add(ComposerPill, {
      id: 'band',
      order: 10,
      show: () => {
        const current = state()

        if (current === null) return undefined

        return {
          label: `${petMark(current)} ${current.pet.species} Lv.${current.pet.level} · ${barOfState(current)} ${current.pet.xp}/${current.pet.threshold} XP`,
          title: 'Vibe Guild',
          tone: current.drop !== null ? ('warning' as const) : undefined,
          run: open,
        }
      },
    })

    ctx.add(Panel, {
      id: 'guild',
      region: 'side',
      width: 'narrow',
      list: input => (input.open.includes('guild') ? [guildTab] : []),
      render: () => (
        <GuildPanel
          state={state()}
          onEquip={() => {
            void equip()
          }}
          onDiscard={() => {
            void discard()
          }}
        />
      ),
    })

    ctx.add(Command, {
      id: 'guild',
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
            ctx.toast.show({ title: 'Vibe Guild', description: 'Pick cat, fox or owl', variant: 'default' })

            return
          }

          void setPet(species)
          return
        }

        open()
      },
    })

    ctx.add(Command, {
      id: 'card',
      title: 'Show the Vibe Guild card',
      group: 'Vibe Guild',
      slash: { name: 'card', arguments: true },
      run: input => {
        const args = (input ?? '').toLowerCase()
        return showCard(args.includes('--footer'), args.includes('--link'))
      },
    })

    const offChanged = guild.events.on('changed', () => {
      void refresh()
    })

    void refresh()

    return () => {
      offChanged()
    }
  },
})
