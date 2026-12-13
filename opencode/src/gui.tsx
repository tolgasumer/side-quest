/** @jsxImportSource solid-js */
import { Show, createSignal } from 'solid-js'

import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'
import { Command, ComposerPill, Panel, Plugin } from '@opencode/plugin/gui'

import { chanceText, oneInText } from '../../plugins/vibe-pets/hooks/pets/loot'
import { reelText } from '../../plugins/vibe-pets/hooks/pets/reels'
import { barOf } from '../../plugins/vibe-pets/hooks/pets/text'
import { VibePetsRpc, type PetCard, type PetState } from './rpc'

type PetClient = {
  getState(input: Record<string, never>): Promise<PetState>
  equip(input: Record<string, never>): Promise<unknown>
  discard(input: Record<string, never>): Promise<unknown>
  pet(input: { species: string }): Promise<unknown>
  name(input: { name: string }): Promise<unknown>
  card(input: Record<string, never>): Promise<PetCard>
  events: { on(name: 'changed', handler: () => void): () => void }
}

const petsTab: HostPanelTab = {
  id: 'pets',
  title: 'Vibe Pets',
  closable: 'compact',
}

function barOfState(state: PetState): string {
  return barOf(state.pet.xp / state.pet.threshold, 8, state.options.glyphs === 'ascii')
}

function bossBarOf(state: PetState): string {
  return barOf(state.boss.hp / state.boss.maxHp, 10, state.options.glyphs === 'ascii')
}

function petMark(state: PetState): string {
  return state.options.glyphs === 'ascii' ? state.pet.species.slice(0, 1).toUpperCase() : state.pet.glyph
}

function petTitleOf(state: PetState): string {
  const label = state.pet.species.slice(0, 1).toUpperCase() + state.pet.species.slice(1)

  return state.pet.name === '' ? label : `${state.pet.name} the ${label}`
}

function reelStripOf(state: PetState, strike: NonNullable<PetState['lastStrike']>): string {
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

function PetPanel(props: {
  state: PetState | null
  onEquip: () => void
  onDiscard: () => void
}) {
  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', gap: '6px', 'min-width': 0 }}>
      <strong style={{ 'font-size': '15px' }}>Vibe Pets</strong>
      <Show when={props.state} fallback={<span style={{ opacity: .6 }}>Loading Vibe Pets.</span>}>
        {(state: () => PetState) => (
          <>
            <div style={{ color: '#ffd66b', 'font-weight': 700 }}>
              {`${petMark(state())} ${petTitleOf(state())} · ${state().pet.stage} · Lv.${state().pet.level} · power ${state().pet.power}`}
            </div>
            <div style={{ opacity: .65, 'font-size': '12px' }}>
              {`${barOfState(state())} ${state().pet.xp}/${state().pet.threshold} XP`}
            </div>
            <div style={{ color: state().boss.elite ? '#ffd66b' : undefined, 'font-weight': 700, 'font-size': '13px' }}>
              {`Boss ${state().boss.depth}${state().boss.elite ? ' · ELITE' : ''} · ${state().boss.name}`}
            </div>
            <div style={{ opacity: .65, 'font-size': '12px' }}>
              {`${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp} · ${Math.max(0, state().boss.limit - state().boss.hits)} hits left`}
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
              {(strike: () => NonNullable<PetState['lastStrike']>) => (
                <div style={{ color: strike().killed ? '#8ee6a8' : '#a89bb8', 'font-size': '12px' }}>
                  {`Last: HIT ${strike().damage} · ${reelStripOf(state(), strike())}${strike().note === null ? '' : ` ${strike().note}`} · ${strike().killed ? 'BOSS DOWN' : strike().escaped ? 'BOSS ESCAPED' : strike().bossName} · +${strike().xp} XP${strike().evolved ? ' · EVOLVED' : ''}`}
                </div>
              )}
            </Show>
            <Show when={state().drop}>
              {(drop: () => NonNullable<PetState['drop']>) => (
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
              {'Work earns XP: edits 1 · failed tests 1 · passing tests 2 · commits and big deletes 3. One charm slot. Styles: heavy doubles a triple, precise rerolls a blank, wild starts with a hit. /pets name <name> names the pet. /pets pet cat|fox|owl picks the look before the first turn.'}
            </div>
          </>
        )}
      </Show>
    </div>
  )
}

export default Plugin.define({
  setup(ctx) {
    const [state, setState] = createSignal<PetState | null>(null)
    const pets = ctx.client.rpc(VibePetsRpc) as unknown as PetClient

    const refresh = async (): Promise<void> => {
      try {
        setState(await pets.getState({}))
      } catch {
        // A closing session can refuse; the last state stays.
      }
    }

    const open = (): void => {
      const session = ctx.sessions.current()

      if (!session) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Open a session first', variant: 'default' })

        return
      }

      ctx.layout.open(`${ctx.id}:pets`, session)
    }

    const equip = async (): Promise<void> => {
      try {
        await pets.equip({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not equip the charm', variant: 'error' })
      }
    }

    const discard = async (): Promise<void> => {
      try {
        await pets.discard({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not discard the charm', variant: 'error' })
      }
    }

    const setPet = async (species: string): Promise<void> => {
      const current = state()

      if (current !== null && !current.pet.canChangeSpecies) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'The look is set once work begins', variant: 'default' })

        return
      }

      try {
        await pets.pet({ species })
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not change the pet', variant: 'error' })
      }
    }

    const setName = async (name: string): Promise<void> => {
      try {
        await pets.name({ name })
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not name the pet', variant: 'error' })
      }
    }

    const showCard = async (footerOnly: boolean, linkOnly: boolean): Promise<void> => {
      try {
        const next = await pets.card({})
        const text = linkOnly ? (next.link ?? next.card) : footerOnly ? next.footer : next.card
        await ctx.system.copy(text)
        ctx.toast.show({
          title: 'Vibe Pets',
          description: linkOnly ? 'Link copied' : footerOnly ? 'Footer copied' : 'Card copied',
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not copy the card', variant: 'error' })
      }
    }

    ctx.add(ComposerPill, {
      id: 'band',
      order: 10,
      show: () => {
        const current = state()

        if (current === null) return undefined

        return {
          label: `${petMark(current)} ${petTitleOf(current)} Lv.${current.pet.level} · ${barOfState(current)} ${current.pet.xp}/${current.pet.threshold} XP`,
          title: 'Vibe Pets',
          tone: current.drop !== null ? ('warning' as const) : undefined,
          run: open,
        }
      },
    })

    ctx.add(Panel, {
      id: 'pets',
      region: 'side',
      width: 'narrow',
      list: input => (input.open.includes('pets') ? [petsTab] : []),
      render: () => (
        <PetPanel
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
      id: 'pets',
      title: 'Open Vibe Pets',
      group: 'Vibe Pets',
      suggested: true,
      slash: { name: 'pets', arguments: true },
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
            ctx.toast.show({ title: 'Vibe Pets', description: 'Pick cat, fox or owl', variant: 'default' })

            return
          }

          void setPet(species)
          return
        }

        if (verb === 'name') {
          const name = words.slice(1).join(' ')

          if (name === '') {
            ctx.toast.show({ title: 'Vibe Pets', description: 'Name your pet: /pets name <name>', variant: 'default' })

            return
          }

          void setName(name)
          return
        }

        open()
      },
    })

    ctx.add(Command, {
      id: 'card',
      title: 'Show the Vibe Pets card',
      group: 'Vibe Pets',
      slash: { name: 'card', arguments: true },
      run: input => {
        const args = (input ?? '').toLowerCase()
        return showCard(args.includes('--footer'), args.includes('--link'))
      },
    })

    const offChanged = pets.events.on('changed', () => {
      void refresh()
    })

    void refresh()

    return () => {
      offChanged()
    }
  },
})
