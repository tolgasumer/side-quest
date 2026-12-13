/** @jsxImportSource solid-js */
import { Show, createSignal } from 'solid-js'

import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'
import { Command, ComposerPill, Panel, Plugin } from '@opencode/plugin/gui'

import { barOf } from '../../plugins/vibe-guild/hooks/guild/text'
import { chanceText, oneInText } from '../../plugins/vibe-guild/hooks/guild/loot'
import { reelText } from '../../plugins/vibe-guild/hooks/guild/reels'
import { VibeGuildRpc, type GuildCard, type GuildState } from './rpc'

type GuildClient = {
  getState(input: Record<string, never>): Promise<GuildState>
  choose(input: { className: string }): Promise<unknown>
  equip(input: Record<string, never>): Promise<unknown>
  discard(input: Record<string, never>): Promise<unknown>
  card(input: Record<string, never>): Promise<GuildCard>
  events: { on(name: 'changed', handler: () => void): () => void }
}

const CLASS_INK: Record<string, string> = {
  Warrior: '#ffb072',
  Rogue: '#8ee6a8',
  Mage: '#8fc7ff',
}

const guildTab: HostPanelTab = {
  id: 'guild',
  title: 'Vibe Guild',
  closable: 'compact',
}

function barOfState(state: GuildState): string {
  return barOf(state.hero.xp / state.hero.threshold, 8, state.options.glyphs === 'ascii')
}

function reelStripOf(state: GuildState, battle: NonNullable<GuildState['lastBattle']>): string {
  const strip = reelText(battle.heroClass, battle.reels, state.options.glyphs === 'ascii')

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
  onChoose: (className: string) => void
  onEquip: () => void
  onDiscard: () => void
}) {
  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', gap: '6px', 'min-width': 0 }}>
      <strong style={{ 'font-size': '15px' }}>Vibe Guild</strong>
      <Show when={props.state} fallback={<span style={{ opacity: .6 }}>Loading Vibe Guild.</span>}>
        {(state: () => GuildState) => (
          <>
            <div style={{ color: CLASS_INK[state().hero.className], 'font-weight': 700 }}>
              {`${state().hero.className} · Lv.${state().hero.level} · power ${state().hero.power}`}
            </div>
            <div style={{ opacity: .65, 'font-size': '12px' }}>{state().hero.reelRule}</div>
            <div style={{ opacity: .65, 'font-size': '12px' }}>
              {`${barOfState(state())} ${state().hero.xp}/${state().hero.threshold} XP · ${state().hero.wins}W / ${state().hero.losses}L`}
            </div>
            <div style={{ 'font-size': '12px' }}>
              {state().charm === null
                ? 'No charm equipped'
                : `${state().charm?.name} · ${state().charm?.className} · ${state().charm?.effect}`}
            </div>
            <Show when={(state().charm?.dropChance ?? 0) > 0}>
              <div style={{ opacity: .55, 'font-size': '11px' }}>
                {`${state().charm?.rarity} · rarity ${chanceText(state().charm?.dropChance ?? 0)} · ${oneInText(state().charm?.dropChance ?? 0)} drops`}
              </div>
            </Show>
            <Show when={state().lastBattle}>
              {(battle: () => NonNullable<GuildState['lastBattle']>) => (
                <div style={{ color: battle().won ? '#8ee6a8' : '#ff8b9a', 'font-size': '12px' }}>
                  {`Last: ${battle().won ? 'WIN' : 'LOSS'} · ${reelStripOf(state(), battle())}${battle().note === null ? '' : ` ${battle().note}`} · ${battle().line} · +${battle().xp} XP`}
                </div>
              )}
            </Show>
            <Show when={state().drop}>
              {(drop: () => NonNullable<GuildState['drop']>) => (
                <div style={{ border: '1px solid rgba(255,214,107,.35)', 'border-radius': '10px', padding: '9px 10px', background: 'rgba(255,214,107,.06)' }}>
                  <div style={{ 'font-weight': 700 }}>{`New charm · ${drop().name}`}</div>
                  <div style={{ opacity: .7, 'font-size': '12px' }}>{`${drop().rarity} · ${drop().className} · ${drop().effect}`}</div>
                  <div style={{ opacity: .55, 'font-size': '11px' }}>{`Rarity ${chanceText(drop().dropChance)} · ${oneInText(drop().dropChance)} drops`}</div>
                  <div style={{ display: 'flex', gap: '7px', 'margin-top': '7px' }}>
                    <button type="button" style={buttonStyle()} onClick={props.onEquip}>Equip</button>
                    <button type="button" style={buttonStyle()} onClick={props.onDiscard}>Discard</button>
                  </div>
                </div>
              )}
            </Show>
            <Show when={state().levelReady}>
              <div style={{ border: '1px solid rgba(255,214,107,.35)', 'border-radius': '10px', padding: '9px 10px', background: 'rgba(255,214,107,.06)' }}>
                <div style={{ 'font-weight': 700 }}>Level up</div>
                <div style={{ opacity: .7, 'font-size': '12px' }}>{`The work lean adds +1 power if you match it.`}</div>
                <div style={{ display: 'flex', gap: '7px', 'margin-top': '7px', 'flex-wrap': 'wrap' }}>
                  <button type="button" style={buttonStyle()} onClick={() => props.onChoose('Warrior')}>Warrior</button>
                  <button type="button" style={buttonStyle()} onClick={() => props.onChoose('Rogue')}>Rogue</button>
                  <button type="button" style={buttonStyle()} onClick={() => props.onChoose('Mage')}>Mage</button>
                </div>
              </div>
            </Show>
            <div style={{ opacity: .5, 'font-size': '11px', 'line-height': 1.45 }}>
              Commits train Warrior. Tests train Rogue. Edits train Mage. Warrior &gt; Rogue &gt; Mage &gt; Warrior. Elite every 5 levels. Omen reels add +1 power per hit; three add +2 more.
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

    const choose = async (className: string): Promise<void> => {
      try {
        await guild.choose({ className })
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Guild', description: 'Could not choose a class', variant: 'error' })
      }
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

        const prompt = current.levelReady || current.drop !== null ? '✦ ' : ''
        const tone: 'warning' | undefined = current.levelReady ? 'warning' : undefined

        return {
          label: `${prompt}${current.hero.className} Lv.${current.hero.level} · ${barOfState(current)} ${current.hero.xp}/${current.hero.threshold} XP`,
          title: 'Vibe Guild',
          tone,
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
          onChoose={className => {
            void choose(className)
          }}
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

        if (verb === 'choose') {
          const className = words[1] ?? ''

          if (!['Warrior', 'Rogue', 'Mage'].some(name => name.toLowerCase() === word)) {
            ctx.toast.show({ title: 'Vibe Guild', description: 'Pick Warrior, Rogue or Mage', variant: 'default' })

            return
          }

          void choose(className)
          return
        }

        if (verb === 'equip') {
          void equip()
          return
        }

        if (verb === 'discard') {
          void discard()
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
