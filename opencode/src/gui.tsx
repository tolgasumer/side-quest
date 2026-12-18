/** @jsxImportSource solid-js */
import { Show, createSignal } from 'solid-js'

import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'
import { Command, ComposerPill, Panel, Plugin, Slot } from '@opencode/plugin/gui'

import { abilityOf, boonOf, charmAbilitiesOf, charmAbilityTextOf, charmBoonTextOf } from '../../plugins/vibe-pets/hooks/pets/abilities'
import { bossGlyph, hitsLeftOf } from '../../plugins/vibe-pets/hooks/pets/boss'
import { chanceText, charmVerdictOf, charmVerdictText, oneInText, styleLabelOf } from '../../plugins/vibe-pets/hooks/pets/loot'
import { momentTextOf, momentToneOf } from '../../plugins/vibe-pets/hooks/pets/moments'
import { PET_STAGE_ASCII, evolveBonusPercentOf, nextStageAt } from '../../plugins/vibe-pets/hooks/pets/pet'
import { hitTextOf, reelFrame } from '../../plugins/vibe-pets/hooks/pets/reels'
import { barOf } from '../../plugins/vibe-pets/hooks/pets/text'
import type { Moment } from '../../plugins/vibe-pets/hooks/pets/types'
import { VibePetsRpc, type CharmView, type DuelReply, type PetCard, type PetState } from './rpc'

type PetClient = {
  getState(input: Record<string, never>): Promise<PetState>
  equip(input: Record<string, never>): Promise<unknown>
  fuse(input: Record<string, never>): Promise<unknown>
  discard(input: Record<string, never>): Promise<unknown>
  evolve(input: Record<string, never>): Promise<unknown>
  pet(input: { species: string }): Promise<unknown>
  name(input: { name: string }): Promise<unknown>
  card(input: Record<string, never>): Promise<PetCard>
  duel(input: { code: string }): Promise<DuelReply>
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

function hitsLeftIn(state: PetState): number {
  return hitsLeftOf(state.boss.hp, state.pet.power)
}

function hitsTextOf(state: PetState): string {
  const hits = hitsLeftIn(state)

  return hits === 1 ? '1 hit left · FINISH IT' : `${hits} hits left`
}

function petMark(state: PetState): string {
  if (state.options.glyphs === 'ascii') {
    return `${state.pet.species.slice(0, 1).toUpperCase()}${PET_STAGE_ASCII[state.pet.stage] ?? ''}`
  }

  return state.pet.glyph
}

function petTitleOf(state: PetState): string {
  const label = state.pet.species.slice(0, 1).toUpperCase() + state.pet.species.slice(1)

  return state.pet.name === '' ? label : `${state.pet.name} the ${label}`
}

function reelStripOf(state: PetState, strike: NonNullable<PetState['lastStrike']>): string {
  const frame = reelFrame(strike.style, strike.reels, state.options.glyphs === 'ascii')

  return state.options.glyphs === 'ascii' ? frame : `🎰${frame}`
}

const STAGE_FG: Record<string, string> = {
  baby: '#f4eef8',
  young: '#8ee6a8',
  adult: '#8fc7ff',
  elder: '#ffd66b',
}

const RARITY_TONE: Record<string, { border: string; background: string; color: string; glow?: string }> = {
  common: { border: 'rgba(255,255,255,.14)', background: 'rgba(255,255,255,.03)', color: '#a89bb8' },
  rare: { border: 'rgba(143,199,255,.5)', background: 'rgba(143,199,255,.07)', color: '#8fc7ff' },
  epic: { border: 'rgba(198,168,255,.5)', background: 'rgba(198,168,255,.08)', color: '#c6a8ff' },
  mythic: { border: 'rgba(255,214,107,.6)', background: 'rgba(255,214,107,.09)', color: '#ffd66b', glow: '0 0 28px rgba(255,214,107,.12)' },
}

function stageFg(stage: string): string {
  return STAGE_FG[stage] ?? '#f4eef8'
}

function rarityTone(rarity: string | undefined): { border: string; background: string; color: string; glow?: string } {
  return RARITY_TONE[rarity ?? ''] ?? RARITY_TONE.common!
}

function momentFg(moment: Moment): string {
  const tone = momentToneOf(moment)

  if (tone === 'success') return '#8ee6a8'
  if (tone === 'warning') return '#ffd66b'
  if (tone === 'suggestion') return '#8fc7ff'

  return '#f4eef8'
}

function verdictFg(drop: CharmView, equipped: CharmView | null): string {
  const verdict = charmVerdictOf(drop, equipped)

  if (verdict === 'upgrade') return '#8ee6a8'
  if (verdict === 'first') return '#ffd66b'
  if (verdict === 'sidegrade') return '#8fc7ff'

  return '#a89bb8'
}

function bossLineOf(state: PetState): string {
  const sigil = bossGlyph(state.boss.name, state.options.glyphs === 'ascii')
  const rank = state.boss.champion ? ' · CHAMPION' : state.boss.elite ? ' · ELITE' : ''
  const cycle = state.boss.cycle > 1 ? ` · Cycle ${state.boss.cycle}` : ''

  return `${sigil} ${state.boss.name}${rank}${state.boss.retry ? ' · REMATCH' : ''}${cycle}`
}

function hitStatusOf(state: PetState, strike: NonNullable<PetState['lastStrike']>): string {
  if (strike.killed) return 'BOSS DOWN'
  if (strike.escaped) return 'BOSS ESCAPED'

  return `${strike.bossName} ${state.boss.hp}/${state.boss.maxHp}`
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

function CharmCard(props: { charm: PetState['charm']; empty?: string }) {
  return (
    <Show
      when={props.charm}
      fallback={(
        <div style={{ border: '1px dashed rgba(255,255,255,.16)', 'border-radius': '12px', padding: '10px 11px', color: '#756a84', 'font-size': '12px' }}>
          {props.empty ?? 'Empty charm slot · defeat a boss to find one.'}
        </div>
      )}
    >
      {(charm: () => NonNullable<PetState['charm']>) => {
        const tone = rarityTone(charm().rarity)
        const boonId = charm().boon
        const boon = boonId === null ? null : boonOf(boonId)

        return (
          <div style={{ border: `1px solid ${tone.border}`, background: tone.background, 'border-radius': '12px', padding: '10px 11px', 'box-shadow': tone.glow ?? 'none' }}>
            <div style={{ display: 'flex', 'justify-content': 'space-between', gap: '8px', 'align-items': 'baseline' }}>
              <strong style={{ color: tone.color, 'font-size': '13px' }}>{charm().name}</strong>
              <span style={{ color: tone.color, 'font-size': '9px', 'letter-spacing': '.12em', 'text-transform': 'uppercase' }}>
                {`${charm().rarity}${charm().tier > 1 ? ` · tier ${charm().tier}` : ''}`}
              </span>
            </div>
            {charmAbilitiesOf(charm()).map(id => (
              <div style={{ color: '#8fc7ff', 'font-size': '11px', 'margin-top': '3px' }}>
                {`${abilityOf(id).name}: ${abilityOf(id).rule}`}
              </div>
            ))}
            {boon === null ? null : (
              <div style={{ color: '#ffd66b', 'font-size': '11px', 'margin-top': '3px' }}>
                {`${boon.name}: ${boon.rule}`}
              </div>
            )}
            <div style={{ color: '#a89bb8', 'font-size': '11px', 'margin-top': '2px' }}>
              {`${styleLabelOf(charm().style)} symbol · ${charm().effect}`}
            </div>
            <div style={{ color: '#756a84', 'font-size': '10px', 'margin-top': '2px' }}>
              {`rarity ${chanceText(charm().dropChance)} · ${oneInText(charm().dropChance)} drops`}
            </div>
          </div>
        )
      }}
    </Show>
  )
}

function PetBand(props: { state: PetState | null }) {
  return (
    <Show when={props.state} fallback={null}>
      {(state: () => PetState) => (
        <div style={{
          display: 'flex',
          'flex-direction': 'column',
          gap: '2px',
          border: '1px solid rgba(255,255,255,.08)',
          'border-radius': '14px',
          padding: '5px 11px',
          background: 'rgba(20,16,26,.55)',
          'font-size': '12px',
          'line-height': 1.5,
          'max-width': '100%',
          overflow: 'hidden',
        }}>
          <div style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '9px' }}>
            <strong style={{ color: stageFg(state().pet.stage) }}>{`${petMark(state())} ${petTitleOf(state())}`}</strong>
            <span style={{ opacity: .7 }}>{`Lv.${state().pet.level} · power ${state().pet.power}`}</span>
            <Show when={state().pet.evolutions > 0}>
              <span style={{ color: '#ffd66b' }}>{`Evolve ${state().pet.evolutions}`}</span>
            </Show>
            <span style={{ opacity: .85 }}>{`${barOfState(state())} ${state().pet.xp}/${state().pet.threshold} XP`}</span>
            <span style={{ opacity: .3 }}>·</span>
            <span style={{ color: state().boss.elite ? '#ffd66b' : '#f4eef8' }}>{bossLineOf(state())}</span>
            <span style={{ opacity: .85 }}>{`${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp}`}</span>
            <span style={{ color: hitsLeftIn(state()) === 1 ? '#ffd66b' : '#a89bb8', 'font-weight': hitsLeftIn(state()) === 1 ? 700 : undefined }}>
              {hitsTextOf(state())}
            </span>
            <span style={{ opacity: .55 }}>{`${Math.max(0, state().boss.limit - state().boss.hits)} rolls left`}</span>
          </div>
          <Show when={state().drop}>
            {(drop: () => NonNullable<PetState['drop']>) => (
              <div style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '7px', 'font-size': '11px', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '2px' }}>
                <strong style={{ color: rarityTone(drop().rarity).color }}>{`NEW ${drop().rarity.toUpperCase()}${drop().tier > 1 ? ` TIER ${drop().tier}` : ''} CHARM`}</strong>
                <span style={{ color: verdictFg(drop(), state().charm), 'font-weight': 700 }}>{charmVerdictText(drop(), state().charm)}</span>
                <span style={{ color: '#ffd66b', 'font-weight': 700 }}>{`FUSE +${drop().fuse}`}</span>
                <span style={{ color: '#f4eef8' }}>{drop().name}</span>
                <span style={{ color: '#8fc7ff' }}>{`${charmAbilityTextOf(drop())}${drop().boon === null ? '' : ` · ${charmBoonTextOf(drop())} boon`}`}</span>
                <span style={{ color: '#a89bb8' }}>{`${drop().effect} · ${chanceText(drop().dropChance)}`}</span>
                <Show when={state().queuedTurn}>
                  <span style={{ color: '#ffd66b', 'font-weight': 700 }}>1 work turn waiting</span>
                </Show>
              </div>
            )}
          </Show>
          <Show when={state().lastStrike}>
            {(strike: () => NonNullable<PetState['lastStrike']>) => (
              <div style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '8px', 'font-size': '11px', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '2px' }}>
                <Show when={strike().moment}>
                  {(moment: () => NonNullable<NonNullable<PetState['lastStrike']>['moment']>) => (
                    <span style={{ color: momentFg(moment()), 'font-weight': 700 }}>{momentTextOf(moment())}</span>
                  )}
                </Show>
                <span style={{ color: strike().reels.some(Boolean) ? '#ffd66b' : '#756a84', 'font-weight': 700, 'letter-spacing': '.02em' }}>
                  {hitTextOf(strike().reels, strike().damage)}
                </span>
                <span style={{ color: '#ffd66b', 'letter-spacing': '.06em' }}>{reelStripOf(state(), strike())}</span>
                <Show when={strike().note}>{(note: () => string) => <span style={{ color: '#8fc7ff', 'font-weight': 700 }}>{note()}</span>}</Show>
                <span style={{ color: strike().killed ? '#8ee6a8' : strike().escaped ? '#ff8b9a' : state().boss.hp / state().boss.maxHp <= 0.25 ? '#ffd66b' : '#a89bb8' }}>
                  {hitStatusOf(state(), strike())}
                </span>
                <span style={{ color: strike().leveled ? '#8ee6a8' : '#756a84' }}>{`+${strike().xp} XP${strike().leveled ? ' · LEVEL UP' : ''}`}</span>
              </div>
            )}
          </Show>
        </div>
      )}
    </Show>
  )
}

function PetPanel(props: {
  state: PetState | null
  onEquip: () => void
  onFuse: () => void
  onDiscard: () => void
  onEvolve: () => void
}) {
  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', gap: '6px', 'min-width': 0 }}>
      <strong style={{ 'font-size': '15px' }}>Vibe Pets</strong>
      <Show when={props.state} fallback={<span style={{ opacity: .6 }}>Loading Vibe Pets.</span>}>
        {(state: () => PetState) => (
          <>
            <Show when={state().greeting}>
              {(greeting: () => string) => <div style={{ color: '#8fc7ff', 'font-size': '12px' }}>{greeting()}</div>}
            </Show>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '7px', 'min-width': 0 }}>
              <strong style={{ color: stageFg(state().pet.stage), 'font-size': '14px', overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' }}>
                {`${petMark(state())} ${petTitleOf(state())}`}
              </strong>
              <span style={{ color: stageFg(state().pet.stage), border: `1px solid ${stageFg(state().pet.stage)}`, 'border-radius': '999px', padding: '1px 6px', 'font-size': '9px', 'letter-spacing': '.1em', 'text-transform': 'uppercase' }}>
                {state().pet.stage}
              </span>
            </div>
            <div style={{ opacity: .72, 'font-size': '12px' }}>
              {`Lv.${state().pet.level} · power ${state().pet.power} · ${barOfState(state())} ${state().pet.xp}/${state().pet.threshold} XP`}
            </div>
            <Show when={state().pet.evolvedPower > 0 || state().pet.keepsakes > 0}>
              <div style={{ color: '#ffd66b', 'font-size': '11px' }}>
                {[
                  state().pet.evolvedPower > 0 ? `Evolved +${state().pet.evolvedPower}` : '',
                  state().pet.keepsakes > 0 ? `Keepsakes +${state().pet.keepsakes}` : '',
                ].filter(Boolean).join(' · ')}
              </div>
            </Show>
            <div style={{ color: state().pet.evolutions > 0 ? '#ffd66b' : '#756a84', 'font-size': '11px' }}>
              {`Evolve ${state().pet.evolutions} · ${nextStageAt(state().pet.level) === null ? 'Evolve ready' : `next form at Lv.${nextStageAt(state().pet.level)}`} · +${evolveBonusPercentOf(state().pet.evolutions)}% damage`}
            </div>
            <Show when={state().mood}>
              {(mood: () => string) => <div style={{ color: '#8fc7ff', 'font-size': '12px', 'font-style': 'italic' }}>{mood()}</div>}
            </Show>
            <Show when={state().pet.canEvolve}>
              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'flex-wrap': 'wrap' }}>
                <button type="button" style={{ ...buttonStyle(), border: '1px solid rgba(255,214,107,.5)', color: '#ffd66b' }} onClick={props.onEvolve}>
                  {`Evolve · Star ${state().pet.evolutions + 1}`}
                </button>
                <span style={{ color: '#756a84', 'font-size': '10px' }}>
                  Adds +10% damage forever. Resets level and form; keeps boss, charm and keepsakes.
                </span>
              </div>
            </Show>
            <div style={{ border: state().boss.elite ? '1px solid rgba(255,214,107,.35)' : '1px solid rgba(255,255,255,.08)', 'border-radius': '12px', padding: '9px 11px', background: state().boss.elite ? 'rgba(255,214,107,.05)' : 'rgba(255,255,255,.025)', 'margin-top': '2px' }}>
              <div style={{ display: 'flex', 'justify-content': 'space-between', gap: '8px', 'align-items': 'baseline' }}>
                <strong style={{ color: state().boss.elite ? '#ffd66b' : '#f4eef8', 'font-size': '13px' }}>
                  {bossLineOf(state())}
                </strong>
                <span style={{ color: '#756a84', 'font-size': '10px' }}>
                  {`Cycle ${state().boss.cycle} · boss ${state().boss.depth}${state().boss.champion ? ' · champion' : state().boss.elite ? ' · elite' : ''}`}
                </span>
              </div>
              <div style={{ opacity: .8, 'font-size': '12px', 'margin-top': '3px' }}>
                {`${bossBarOf(state())} ${state().boss.hp}/${state().boss.maxHp} · ${hitsTextOf(state())}`}
              </div>
              <div style={{ color: '#756a84', 'font-size': '10px', 'margin-top': '2px' }}>
                {`${Math.max(0, state().boss.limit - state().boss.hits)} rolls left`}
              </div>
            </div>
            <div style={{ color: '#756a84', 'font-size': '9px', 'letter-spacing': '.12em', 'text-transform': 'uppercase', 'margin-top': '4px' }}>Equipped</div>
            <CharmCard charm={state().charm} />
            <Show when={state().lastStrike}>
              {(strike: () => NonNullable<PetState['lastStrike']>) => (
                <>
                  <Show when={strike().moment}>
                    {(moment: () => NonNullable<NonNullable<PetState['lastStrike']>['moment']>) => (
                      <div style={{ color: momentFg(moment()), 'font-weight': 700, 'letter-spacing': '.04em', 'font-size': '12px' }}>{momentTextOf(moment())}</div>
                    )}
                  </Show>
                  <div style={{ color: strike().killed ? '#8ee6a8' : strike().escaped ? '#ffd66b' : '#a89bb8', 'font-size': '12px' }}>
                    <span>{`Last: ${hitTextOf(strike().reels, strike().damage)} `}</span>
                    <span style={{ color: '#ffd66b', 'letter-spacing': '.06em' }}>{reelStripOf(state(), strike())}</span>
                    <Show when={strike().note}>{(note: () => string) => <span style={{ color: '#8fc7ff', 'font-weight': 700 }}>{note()}</span>}</Show>
                    <span>{` · ${hitStatusOf(state(), strike())} · +${strike().xp} XP`}</span>
                  </div>
                </>
              )}
            </Show>
            <Show when={state().drop}>
              {(drop: () => NonNullable<PetState['drop']>) => (
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '5px', 'margin-top': '3px' }}>
                  <div style={{ color: rarityTone(drop().rarity).color, 'font-size': '9px', 'letter-spacing': '.12em', 'text-transform': 'uppercase' }}>New charm</div>
                  <div style={{ color: verdictFg(drop(), state().charm), 'font-size': '11px', 'font-weight': 700 }}>{charmVerdictText(drop(), state().charm)}</div>
                  <CharmCard charm={drop()} />
                  <div style={{ color: '#8fc7ff', 'font-size': '11px' }}>{`Fuse for +${drop().fuse} permanent power`}</div>
                  <Show when={state().queuedTurn}>
                    <div style={{ color: '#ffd66b', 'font-size': '11px' }}>1 work turn waiting · resolve the charm to play it.</div>
                  </Show>
                  <div style={{ display: 'flex', gap: '7px', 'margin-top': '2px' }}>
                    <button type="button" style={buttonStyle()} onClick={props.onEquip}>Equip</button>
                    <button type="button" style={buttonStyle()} onClick={props.onFuse}>{`Fuse +${drop().fuse}`}</button>
                    <button type="button" style={buttonStyle()} onClick={props.onDiscard}>Discard</button>
                  </div>
                </div>
              )}
            </Show>
            <div style={{ opacity: .5, 'font-size': '11px', 'line-height': 1.45 }}>
              {'Work earns XP: edits 1 · failed tests 1 · passing tests 2 · commits and big deletes 3. Each hit deals your full power; three hits deal 3x damage and a miss deals nothing. One charm slot; the hit symbol only changes the icon. Fuse drops for permanent power; Evolve at Elder Lv.15 saves power and resets your level, not the boss. A nap earns 1 XP per hour away, up to 8. /pets name <name> names the pet. /pets pet cat|fox|owl picks the look before the first turn.'}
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
      void refresh()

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

    const fuse = async (): Promise<void> => {
      try {
        await pets.fuse({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not fuse the charm', variant: 'error' })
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

    const evolve = async (): Promise<void> => {
      const current = state()

      if (current !== null && !current.pet.canEvolve) {
        ctx.toast.show({ title: 'Vibe Pets', description: 'You can Evolve at Elder Lv.15', variant: 'default' })

        return
      }

      try {
        await pets.evolve({})
        await refresh()
        const next = state()
        ctx.toast.show({
          title: 'Vibe Pets',
          description: next === null ? 'Evolved' : `★ Evolved · Star ${next.pet.evolutions} · +${evolveBonusPercentOf(next.pet.evolutions)}% damage`,
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not evolve the pet', variant: 'error' })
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

    const runDuel = async (code: string): Promise<void> => {
      try {
        const reply = await pets.duel({ code })

        if (!reply.ok) {
          ctx.toast.show({ title: 'Vibe Pets', description: reply.text, variant: 'default' })

          return
        }

        const copy = reply.link ?? reply.code ?? reply.text

        await ctx.system.copy(copy)
        ctx.toast.show({
          title: 'Vibe Pets',
          description: reply.link === null ? 'Duel code copied' : `Duel link copied · ${reply.summary}`,
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Vibe Pets', description: 'Could not run the duel', variant: 'error' })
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

        if (current === null) return { label: '🐾 Vibe Pets', title: 'Vibe Pets', run: open }

        return {
          label: `${petMark(current)} ${petTitleOf(current)} Lv.${current.pet.level} · ${barOfState(current)} ${current.pet.xp}/${current.pet.threshold} XP`,
          title: 'Vibe Pets',
          tone: current.drop !== null ? ('warning' as const) : undefined,
          run: open,
        }
      },
    })

    ctx.add(Slot, {
      at: 'session.header',
      order: 10,
      render: input => (input.active ? <PetBand state={state()} /> : null),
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
          onFuse={() => {
            void fuse()
          }}
          onDiscard={() => {
            void discard()
          }}
          onEvolve={() => {
            void evolve()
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

        if (verb === 'discard') {
          void discard()
          return
        }

        if (verb === 'evolve') {
          void evolve()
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
