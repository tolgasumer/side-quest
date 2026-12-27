/** @jsxImportSource solid-js */
import { Show, createSignal } from 'solid-js'

import type { PanelTab as HostPanelTab } from '@opencode/plugin/gui'
import { Command, ComposerPill, Panel, Plugin, Slot } from '@opencode/plugin/gui'

import { abilityOf, boonOf, charmAbilitiesOf, charmAbilityTextOf, charmBoonTextOf } from '../../plugins/side-quest/hooks/pets/abilities'
import { CHAMPION_EVERY, ELITE_EVERY, MAX_QUEUED_TURNS, bossDisplayNameOf, bossGlyph, bossMilestoneOf, cycleAccentOf, hitsLeftOf } from '../../plugins/side-quest/hooks/pets/boss'
import { fightHighlightsOf, fightNotesOf, fightSummaryOf, fightTripleCountOf, spinHistoryOf, streakTextOf, type FightHighlight, type SpinHistoryLine } from '../../plugins/side-quest/hooks/pets/fight'
import { spinPreviewTextOf, winPreviewTextOf } from '../../plugins/side-quest/hooks/pets/engine'
import { chanceText, charmChangeOf, oneInText, type CharmVerdict } from '../../plugins/side-quest/hooks/pets/loot'
import { momentTextOf, momentToneOf } from '../../plugins/side-quest/hooks/pets/moments'
import { PET_LOOK, PET_SPECIES, PET_STAGE_ASCII, evolveBonusPercentOf, nextStageAt } from '../../plugins/side-quest/hooks/pets/pet'
import { reelBlankOf, reelMarkOf } from '../../plugins/side-quest/hooks/pets/reels'
import { bossSpriteDataUrl, petSpriteDataUrl } from '../../plugins/side-quest/hooks/pets/sprites'
import type { Moment, PetSpecies } from '../../plugins/side-quest/hooks/pets/types'
import { SideQuestRpc, type DuelReply, type PetCard, type PetState } from './rpc'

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

const petsTab: HostPanelTab = {
  id: 'pets',
  title: 'Side Quest',
  closable: 'compact',
}

const FAINT = '#9386a5'

const GUI_CSS = `
@keyframes vp-pop { 0% { transform: translateY(2px); opacity: .35; } 100% { transform: translateY(0); opacity: 1; } }
@keyframes vp-drop-in { 0% { transform: translateY(6px); opacity: 0; } 100% { transform: translateY(0); opacity: 1; } }
@keyframes vp-glow { 0%, 100% { box-shadow: 0 0 16px rgba(255,214,107,.10); } 50% { box-shadow: 0 0 30px rgba(255,214,107,.26); } }
@keyframes vp-pulse { 0%, 100% { opacity: .78; } 50% { opacity: 1; } }
@keyframes vp-slot-roll { 0% { transform: translateY(0); } 72% { transform: translateY(calc(-80% - 2px)); } 100% { transform: translateY(-80%); } }
@keyframes vp-slot-roll-slow { 0% { transform: translateY(0); } 60% { transform: translateY(calc(-80% - 8px)); } 74% { transform: translateY(calc(-80% + 3px)); } 86% { transform: translateY(calc(-80% - 1px)); } 100% { transform: translateY(-80%); } }
@keyframes vp-jackpot-glow { 0%, 100% { box-shadow: 0 0 0 rgba(255,214,107,0); } 45% { box-shadow: 0 0 18px rgba(255,214,107,.55); } }
@keyframes vp-level-up { 0% { transform: translateY(4px) scale(.88); opacity: 0; } 60% { transform: translateY(-2px) scale(1.08); opacity: 1; } 100% { transform: none; opacity: 1; } }
@keyframes vp-hit-flash { 0% { opacity: .9; } 100% { opacity: 0; } }
@keyframes vp-splash { 0% { transform: scale(.96) translateY(4px); opacity: 0; } 100% { transform: none; opacity: 1; } }
@keyframes vp-pet-idle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1px); } }
@keyframes vp-react-hop { 0%, 100% { transform: translateY(0) scale(1); } 30% { transform: translateY(-5px) scale(1.08); } 60% { transform: translateY(0) scale(.98); } 80% { transform: translateY(-2px) scale(1.02); } }
@keyframes vp-react-droop { 0%, 100% { transform: translateY(0) rotate(0); } 40% { transform: translateY(3px) rotate(-4deg) scale(.96); } 75% { transform: translateY(2px) rotate(3deg) scale(.98); } }
@keyframes vp-react-sparkle { 0% { transform: scale(1); filter: brightness(1); } 35% { transform: scale(1.14) rotate(-3deg); filter: brightness(1.35) drop-shadow(0 0 8px rgba(255,214,107,.8)); } 70% { transform: scale(1.04) rotate(2deg); } 100% { transform: none; filter: brightness(1); } }
@keyframes vp-boss-shake { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-4px) rotate(-3deg); } 45% { transform: translateX(4px) rotate(3deg); } 70% { transform: translateX(-2px); } }
@keyframes vp-boss-wobble { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } }
@keyframes vp-stage-frame { 0% { opacity: 0; transform: translateY(6px); visibility: visible; } 14% { opacity: 1; transform: none; } 86% { opacity: 1; transform: none; } 100% { opacity: 0; transform: translateY(-4px); visibility: hidden; } }
@keyframes vp-stage-frame-last { 0% { opacity: 0; transform: translateY(6px); } 14% { opacity: 1; transform: none; } 100% { opacity: 1; transform: none; } }
@keyframes vp-drop-reveal { 0% { opacity: 0; transform: translateY(7px) scale(.97); } 60% { opacity: 1; transform: translateY(-1px) scale(1.015); } 100% { transform: none; } }
@keyframes vp-rarity-pop { 0% { transform: scale(.92); opacity: .55; } 50% { transform: scale(1.06); opacity: 1; } 100% { transform: none; opacity: 1; } }
@keyframes vp-rarity-glow { 0%, 100% { text-shadow: 0 0 10px rgba(255,214,107,.45); } 50% { text-shadow: 0 0 20px rgba(255,214,107,.9); } }
@keyframes vp-burst { 0% { opacity: 0; transform: translateY(5px) scale(.5); } 30% { opacity: 1; } 100% { opacity: 0; transform: translateY(-26px) scale(1); } }
@keyframes vp-streak-glow { 0%, 100% { opacity: .45; transform: scale(.94); } 50% { opacity: 1; transform: scale(1.08); } }
@keyframes vp-so-close { 0% { transform: scale(.85); opacity: 0; } 55% { transform: scale(1.12); opacity: 1; } 100% { transform: none; opacity: 1; } }
.vp-band-moment { animation: vp-pop .28s ease-out; }
.vp-drop-in { position: relative; border-radius: 8px; animation: vp-drop-reveal .36s cubic-bezier(.2,.8,.2,1); }
.vp-drop-head { display: flex; align-items: baseline; gap: 7px; flex-wrap: wrap; transform-origin: left center; }
.vp-drop-in.vp-rarity-epic .vp-drop-head { animation: vp-rarity-pop .55s ease-out .08s both; text-shadow: 0 0 12px rgba(198,168,255,.55); }
.vp-drop-in.vp-rarity-mythic .vp-drop-head { animation: vp-rarity-pop .7s cubic-bezier(.2,.8,.2,1) .08s both, vp-rarity-glow 1.8s ease-in-out .8s infinite; text-shadow: 0 0 14px rgba(255,214,107,.75); }
.vp-burst { position: absolute; top: 9px; right: 9px; width: 0; height: 0; pointer-events: none; }
.vp-burst i { position: absolute; left: 0; top: 0; display: block; }
.vp-burst b { display: block; width: 4px; height: 4px; margin: -2px; border-radius: 999px; background: #c6a8ff; box-shadow: 0 0 6px #c6a8ff; animation: vp-burst .7s ease-out both; }
.vp-burst.is-mythic b { background: #ffd66b; box-shadow: 0 0 7px #ffd66b; }
.vp-mythic { animation: vp-glow 2.4s ease-in-out infinite; }
.vp-evolve-ready { animation: vp-pulse 1.6s ease-in-out infinite; }
.vp-stage-click { display: block; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; border-radius: 10px; transition: background .16s ease; }
.vp-stage-click:hover { background: rgba(255,255,255,.03); }
.vp-stage-click:active { background: rgba(255,255,255,.05); }
.vp-ladder { display: inline-flex; align-items: center; gap: 2px; flex: 1 1 80px; min-width: 72px; max-width: 170px; }
.vp-ladder-row { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
.vp-ladder-pip { display: block; flex: 1 1 0; min-width: 2px; max-width: 8px; height: 4px; border-radius: 999px; background: rgba(255,255,255,.12); }
.vp-ladder-pip.is-elite { height: 6px; background: rgba(255,255,255,.2); }
.vp-ladder-pip.is-champion { height: 7px; max-width: 9px; }
.vp-ladder-pip.is-champion:not(.is-done):not(.is-now) { background: rgba(255,214,107,.4); }
.vp-ladder-pip.is-done { background: currentColor; opacity: .5; }
.vp-ladder-pip.is-now { background: currentColor; box-shadow: 0 0 6px currentColor; }
.vp-ladder-pip.is-upcoming { animation: vp-pulse 1.4s ease-in-out infinite; }
.vp-rematch { display: inline-block; color: #ffd66b; border: 1px solid rgba(255,214,107,.55); background: rgba(255,214,107,.1); border-radius: 999px; padding: 0 6px; font-size: 10px; font-weight: 800; letter-spacing: .04em; white-space: nowrap; }
.vp-so-close { display: inline-block; color: #ffd66b; border: 1px solid rgba(255,214,107,.6); background: rgba(255,214,107,.12); border-radius: 999px; padding: 0 6px; font-size: 10px; font-weight: 800; letter-spacing: .05em; animation: vp-so-close .5s ease-out, vp-pulse 1.1s ease-in-out .5s infinite; }
.vp-stage { display: grid; }
.vp-stage-frame { grid-area: 1 / 1; display: flex; flex-direction: column; gap: 5px; opacity: 0; animation-name: vp-stage-frame; animation-timing-function: ease; animation-fill-mode: both; }
.vp-stage-frame.is-last { animation-name: vp-stage-frame-last; }
.vp-stage-frame.is-jackpot .vp-slot { border-color: #ffd66b; box-shadow: inset 0 0 14px rgba(255,214,107,.25), 0 0 22px rgba(255,214,107,.45); }
.vp-stage-boss { image-rendering: pixelated; display: block; flex: 0 0 auto; }
.vp-stage-boss.is-down { opacity: .45; transform: rotate(8deg); }
.vp-stage-meta { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; min-height: 15px; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #9386a5; }
.vp-spin-pips { display: inline-flex; align-items: center; gap: 3px; }
.vp-spin-pip { display: block; width: 8px; height: 3px; border-radius: 999px; background: rgba(255,255,255,.14); }
.vp-spin-pip.is-past { background: rgba(255,214,107,.38); }
.vp-spin-pip.is-now { width: 12px; background: #ffd66b; }
.vp-spin-pip.is-free { background: rgba(143,199,255,.35); }
.vp-spin-pip.is-free.is-now { background: #8fc7ff; }
.vp-jackpot { display: inline-block; color: #ffd66b; font-weight: 800; background: rgba(255,214,107,.12); border: 1px solid rgba(255,214,107,.55); border-radius: 6px; padding: 0 5px; animation: vp-jackpot-glow .9s ease-out 2; }
.vp-final-spin { color: #ffd66b; border: 1px solid rgba(255,214,107,.6); border-radius: 999px; padding: 0 6px; font-weight: 800; animation: vp-pulse .6s ease-in-out infinite; }
.vp-trigger { display: inline-block; padding: 1px 6px; border-radius: 999px; border: 1px solid rgba(143,199,255,.35); background: rgba(143,199,255,.08); color: #8fc7ff; font-size: 10px; font-weight: 700; white-space: nowrap; }
.vp-pet-react { display: inline-flex; position: relative; }
.vp-pet-react > * { position: relative; z-index: 1; }
.vp-pet-react::before { content: ''; position: absolute; inset: -4px; border-radius: 50%; pointer-events: none; z-index: 0; opacity: 0; }
.vp-pet-react.vp-streak-1::before, .vp-pet-react.vp-streak-2::before, .vp-pet-react.vp-streak-3::before { opacity: .45; animation: vp-streak-glow 1.8s ease-in-out infinite; }
.vp-pet-react.vp-streak-1::before { background: radial-gradient(circle, rgba(255,214,107,.35), transparent 70%); }
.vp-pet-react.vp-streak-2::before { inset: -5px; background: radial-gradient(circle, rgba(255,170,90,.45), rgba(255,214,107,.12) 55%, transparent 72%); animation-duration: 1.5s; }
.vp-pet-react.vp-streak-3::before { inset: -6px; background: radial-gradient(circle, rgba(255,120,90,.5), rgba(255,214,107,.25) 50%, transparent 72%); animation-duration: 1.1s; }
.vp-pet-react.vp-react-hop { animation: vp-react-hop .6s ease-out; }
.vp-pet-react.vp-react-droop { animation: vp-react-droop .7s ease-out; }
.vp-pet-react.vp-react-sparkle { animation: vp-react-sparkle .65s ease-out; }
.vp-boss-shake { display: inline-flex; flex: 0 0 auto; animation: vp-boss-shake .45s ease-out; }
.vp-boss-sprite.is-low { animation: vp-boss-wobble 1.4s ease-in-out infinite; }
.vp-slot { --vp-cell-w: 18px; --vp-cell-h: 22px; --vp-face: 12px; display: inline-flex; align-items: center; gap: 2px; padding: 2px; box-sizing: border-box; background: #0b0812; border: 1px solid rgba(255,214,107,.42); border-radius: 6px; box-shadow: inset 0 0 10px rgba(0,0,0,.6), inset 0 1px 0 rgba(255,255,255,.06); vertical-align: middle; flex: 0 0 auto; }
.vp-slot--normal { --vp-cell-w: 24px; --vp-cell-h: 30px; --vp-face: 16px; gap: 3px; padding: 3px; }
.vp-slot.is-triple { border-color: #ffd66b; box-shadow: inset 0 0 14px rgba(255,214,107,.18), 0 0 16px rgba(255,214,107,.3); }
.vp-slot.is-blank { border-color: rgba(255,255,255,.2); box-shadow: inset 0 0 10px rgba(0,0,0,.55); }
.vp-slot.is-critical { border-color: #ffd66b; box-shadow: inset 0 0 12px rgba(0,0,0,.6), 0 0 12px rgba(255,214,107,.22); }
.vp-slot-reel { display: block; width: var(--vp-cell-w); height: var(--vp-cell-h); box-sizing: border-box; overflow: hidden; border: 1px solid rgba(255,255,255,.12); border-radius: 4px; background: #07050d; flex: 0 0 auto; }
.vp-slot-reel.hit { border-color: rgba(255,214,107,.4); background: #110d1b; }
.vp-slot-strip { display: flex; flex-direction: column; transform: translateY(-80%); animation: vp-slot-roll .52s cubic-bezier(.2,.75,.25,1) both; will-change: transform; }
.vp-slot.is-critical .vp-slot-strip { animation-name: vp-slot-roll-slow; animation-duration: .9s; animation-timing-function: cubic-bezier(.16,.8,.22,1); }
.vp-slot-face { display: flex; align-items: center; justify-content: center; height: calc(var(--vp-cell-h) - 2px); font-size: var(--vp-face); font-weight: 700; line-height: 1; color: #ffd66b; }
.vp-slot-reel.miss .vp-slot-face { color: #6f6382; }
.vp-replay { background: rgba(255,255,255,.04); color: #b4a9d2; border: 1px solid rgba(255,214,107,.28); border-radius: 999px; padding: 2px 8px; font: inherit; font-size: 10px; cursor: pointer; white-space: nowrap; }
.vp-replay:hover { color: #ffd66b; border-color: rgba(255,214,107,.55); }
.vp-level-up { display: inline-block; color: #8ee6a8; font-weight: 800; animation: vp-level-up .45s cubic-bezier(.2,.8,.2,1); }
.vp-hit-flash { position: absolute; inset: 0; border-radius: 12px; pointer-events: none; border: 2px solid rgba(255,214,107,.65); box-shadow: 0 0 22px rgba(255,214,107,.22); animation: vp-hit-flash .55s ease-out forwards; }
.vp-champion-down { border: 1px solid rgba(255,214,107,.55) !important; background: linear-gradient(120deg, rgba(255,214,107,.18), rgba(198,168,255,.10)) !important; padding: 2px 7px; border-radius: 7px; }
.vp-splash { display: flex; flex-direction: column; gap: 2px; border-radius: 12px; padding: 10px 12px; border: 1px solid rgba(255,214,107,.55); background: linear-gradient(135deg, rgba(255,214,107,.16), rgba(198,168,255,.08)); animation: vp-splash .45s ease-out; }
.vp-champion { box-shadow: 0 0 0 1px rgba(255,214,107,.16), 0 0 22px rgba(255,214,107,.10); }
.vp-meter { display: inline-flex; height: 7px; border-radius: 999px; background: rgba(255,255,255,.10); overflow: hidden; vertical-align: middle; flex: 0 0 auto; }
.vp-meter > i { display: block; height: 100%; border-radius: 999px; transition: width .35s cubic-bezier(.2,.7,.2,1), background .35s ease; }
.vp-bar-row { display: inline-flex; align-items: center; gap: 6px; }
.vp-pet-sprite { image-rendering: pixelated; display: block; animation: vp-pet-idle 3.4s ease-in-out infinite; }
.vp-boss-sprite { image-rendering: pixelated; display: inline-block; flex: 0 0 auto; }
.vp-starter { animation: vp-drop-in .3s ease-out; }
.vp-name-input { flex: 1 1 120px; min-width: 100px; background: rgba(255,255,255,.05); color: #f4eef8; border: 1px solid rgba(255,255,255,.16); border-radius: 8px; padding: 4px 7px; font: inherit; font-size: 12px; }
.vp-name-input:focus { outline: none; border-color: rgba(255,214,107,.6); }
.vp-equipped { border: 1px solid rgba(255,255,255,.12); border-radius: 10px; }
.vp-equipped summary { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; padding: 6px 9px; cursor: pointer; list-style: none; }
.vp-equipped summary::-webkit-details-marker { display: none; }
.vp-equipped summary::after { content: '▾'; margin-left: auto; color: #9386a5; font-size: 10px; }
.vp-equipped[open] summary::after { transform: rotate(180deg); }
.vp-equipped-tag { color: #9386a5; font-size: 9px; letter-spacing: .12em; text-transform: uppercase; }
.vp-equipped-body { display: flex; flex-direction: column; gap: 2px; margin: 0 9px 8px; padding-top: 5px; border-top: 1px solid rgba(255,255,255,.08); }
@media (prefers-reduced-motion: reduce) {
  .vp-band-moment, .vp-drop-in, .vp-drop-head, .vp-mythic, .vp-evolve-ready, .vp-slot-strip, .vp-level-up, .vp-hit-flash, .vp-splash, .vp-pet-sprite, .vp-final-spin, .vp-pet-react, .vp-pet-react::before, .vp-boss-shake, .vp-boss-sprite, .vp-jackpot, .vp-ladder-pip.is-upcoming, .vp-so-close { animation: none !important; }
  .vp-burst { display: none; }
  .vp-stage-frame { display: none; animation: none !important; }
  .vp-stage-frame.is-last { display: flex; opacity: 1 !important; }
  .vp-meter > i { transition: none !important; }
  .vp-stage-click { transition: none !important; }
}
`

function Meter(props: { value: number; color: string; width?: number }) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(props.value) ? props.value : 0)) * 100

  return (
    <span class="vp-meter" aria-hidden="true" style={{ width: `${props.width ?? 72}px` }}>
      <i style={{ width: `${pct}%`, background: props.color }} />
    </span>
  )
}

function queuedCountTextOf(count: number): string {
  const full = count >= MAX_QUEUED_TURNS ? ' (full)' : ''

  return `${count} work turn${count === 1 ? '' : 's'} waiting${full}`
}

function queuedHelpTextOf(count: number): string {
  return `${queuedCountTextOf(count)} · equip or fuse the charm to play ${count === 1 ? 'it' : 'them'}`
}

function winPercentOf(chance: number): number {
  if (!Number.isFinite(chance)) return 0

  return Math.round(Math.min(1, Math.max(0, chance)) * 100)
}

function winToneOf(chance: number): string {
  const percent = winPercentOf(chance)

  if (percent >= 75) return '#8ee6a8'
  if (percent >= 40) return '#ffd66b'

  return '#ff8b9a'
}

function evolveStatusTextOf(state: PetState): string {
  const next = nextStageAt(state.pet.level)

  if (state.pet.canEvolve) return '★ Evolve ready · +10% damage forever'

  if (state.pet.evolutions > 0) {
    const bonus = `+${evolveBonusPercentOf(state.pet.evolutions)}% damage`

    return next === null
      ? `Evolve ${state.pet.evolutions} · finish the waiting charm first · ${bonus}`
      : `Evolve ${state.pet.evolutions} · next form at Lv.${next} · ${bonus}`
  }

  if (state.pet.level >= 13) {
    return next === null
      ? 'Evolve ready · finish the waiting charm first · +10% damage forever'
      : 'Evolve at Lv.15 · +10% damage forever'
  }

  return ''
}

function streakTierOf(streak: number): 0 | 1 | 2 | 3 {
  if (streak >= 10) return 3
  if (streak >= 5) return 2
  if (streak >= 3) return 1

  return 0
}

function closeEscapeOf(state: PetState): boolean {
  const moment = state.lastStrike?.moment ?? null

  if (moment === null || moment.kind !== 'escape') return false

  return hitsLeftOf(moment.hpLeft, state.pet.power) <= 1
}

type BossDownMoment = Extract<Moment, { kind: 'boss-down' }>

function championDownOf(state: PetState): BossDownMoment | null {
  const moment = state.lastStrike?.moment ?? null

  return moment !== null && moment.kind === 'boss-down' && moment.champion ? moment : null
}

function bannerMomentOf(state: PetState): Moment | null {
  return championDownOf(state) === null ? state.lastStrike?.moment ?? null : null
}

function bossHpColor(boss: PetState['boss']): string {
  if (boss.champion) return '#ffd66b'
  if (boss.elite) return '#ffb072'

  return '#ff8b9a'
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

const SLOT_FILL = {
  emoji: ['⚔', '✦', '·', '🗡'],
  ascii: ['H', '*', '.', 'P'],
}

function lastReelsOf(strike: NonNullable<PetState['lastStrike']>): boolean[] {
  return strike.rounds.at(-1)?.reels ?? strike.reels
}

function strikeKeyOf(state: PetState, strike: NonNullable<PetState['lastStrike']>): string {
  return `${state.strikeSerial ?? 0}:${strike.rolls}:${strike.damage}:${strike.xp}:${strike.bossName}`
}

/** Three physical-feeling reel windows that roll into place and settle left to right. */
function SlotWindow(props: {
  reels: readonly boolean[]
  style: NonNullable<PetState['lastStrike']>['style']
  ascii: boolean
  size?: 'compact' | 'normal'
  delay?: number
  critical?: boolean
}) {
  const hits = props.reels.filter(Boolean).length
  const fill = props.ascii ? SLOT_FILL.ascii : SLOT_FILL.emoji
  const mark = reelMarkOf(props.style, props.ascii)
  const blank = reelBlankOf(props.ascii)
  const classes = `vp-slot vp-slot--${props.size ?? 'compact'}${hits === 3 ? ' is-triple' : hits === 0 ? ' is-blank' : ''}${props.critical === true ? ' is-critical' : ''}`
  const stagger = props.critical === true ? 90 : 65

  return (
    <span class={classes} role="img" aria-label={`Slot reels: ${hits} of 3 hit`}>
      {props.reels.map((hit, index) => (
        <span class={`vp-slot-reel ${hit ? 'hit' : 'miss'}`}>
          <span class="vp-slot-strip" style={{ 'animation-delay': `${(props.delay ?? 0) + index * stagger}ms` }}>
            {[...fill, hit ? mark : blank].map(face => (
              <span class="vp-slot-face">{face}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  )
}

const STAGE_TRIGGER_SKIP = new Set(['WILD locked', 'SNACK +2 XP'])

function stageTriggersOf(line: SpinHistoryLine): string[] {
  return line.triggers.filter(trigger => !STAGE_TRIGGER_SKIP.has(trigger))
}

function SpinPips(props: { lines: readonly SpinHistoryLine[]; current: number }) {
  const total = props.lines.length
  const currentLine = props.lines[props.current - 1]
  const extras = [
    currentLine?.counted === false ? 'free spin' : '',
    currentLine?.final === true ? 'final spin' : '',
  ].filter(Boolean)
  const label = `Spin ${props.current} of ${total}${extras.length > 0 ? ` · ${extras.join(' · ')}` : ''}`

  return (
    <span class="vp-spin-pips" role="img" aria-label={label} title={label}>
      {props.lines.map((line, index) => (
        <span
          class={`vp-spin-pip${index + 1 < props.current ? ' is-past' : index + 1 === props.current ? ' is-now' : ''}${line.counted ? '' : ' is-free'}`}
        />
      ))}
    </span>
  )
}

/** A tiny 20-boss cycle track with elite marks and a champion cap. */
function CycleLadder(props: { cycle: number; depth: number }) {
  const position = () => ((Math.max(1, props.depth) - 1) % CHAMPION_EVERY) + 1
  const accent = () => cycleAccentOf(props.cycle)
  const label = () => `Cycle ${props.cycle} · boss ${position()} of ${CHAMPION_EVERY}`

  return (
    <span class="vp-ladder" role="img" aria-label={label()} title={label()} style={{ color: accent() }}>
      {Array.from({ length: CHAMPION_EVERY }, (_, index) => {
        const spot = index + 1
        const elite = spot % ELITE_EVERY === 0 && spot !== CHAMPION_EVERY
        const champion = spot === CHAMPION_EVERY
        const done = () => spot < position()
        const now = () => spot === position()
        const upcoming = () => champion && position() >= CHAMPION_EVERY - 1
        const pip = () => `Boss ${spot}${elite ? ' · elite' : champion ? ' · champion' : ''}${done() ? ' · cleared' : now() ? ' · current' : ''}`

        return (
          <span
            class={`vp-ladder-pip${elite ? ' is-elite' : ''}${champion ? ' is-champion' : ''}${done() ? ' is-done' : ''}${now() ? ' is-now' : ''}${upcoming() ? ' is-upcoming' : ''}`}
            title={pip()}
          />
        )
      })}
    </span>
  )
}

function SlotStage(props: { strike: NonNullable<PetState['lastStrike']>; ascii: boolean }) {
  const lines = spinHistoryOf(props.strike, props.ascii)
  const step = Math.min(520, Math.max(260, Math.floor(5200 / Math.max(1, lines.length))))

  return (
    <div class="vp-stage" role="list" aria-label="Every spin of the last fight">
      {lines.map((line, index) => {
        const last = index === lines.length - 1
        const triggers = stageTriggersOf(line)

        return (
          <div
            class={`vp-stage-frame${last ? ' is-last' : ''}${line.final ? ' is-final' : ''}${line.jackpot ? ' is-jackpot' : ''}`}
            role="listitem"
            style={{
              'animation-delay': `${index * step}ms`,
              'animation-duration': `${last ? Math.max(520, step) : step}ms`,
            }}
          >
            <div class="vp-stage-meta">
              <SpinPips lines={lines} current={line.spin} />
              <Show when={line.final}>
                <span class="vp-final-spin">FINAL SPIN</span>
              </Show>
            </div>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '10px', 'flex-wrap': 'wrap' }}>
              <SlotWindow
                reels={props.strike.rounds[index]?.reels ?? []}
                style={props.strike.style}
                ascii={props.ascii}
                size="normal"
                delay={index * step}
                critical={last}
              />
              <div style={{ display: 'flex', 'flex-direction': 'column', gap: '3px', 'min-width': 0, flex: '1 1 140px' }}>
                <div style={{ display: 'flex', 'align-items': 'baseline', gap: '6px', 'flex-wrap': 'wrap' }}>
                  <span style={{ color: line.hit ? '#ffd66b' : FAINT, 'font-weight': 800, 'font-size': '14px' }}>
                    {line.hit ? `HIT ${line.damage}` : 'MISS'}
                  </span>
                  <Show when={line.triple && !line.jackpot}>
                    <span style={{ color: '#ffd66b', 'font-weight': 800, 'font-size': '11px' }}>TRIPLE!</span>
                  </Show>
                  <Show when={line.jackpot}>
                    <span class="vp-jackpot" style={{ 'font-size': '10px' }}>JACKPOT!</span>
                  </Show>
                </div>
                <Show when={triggers.length > 0}>
                  <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '3px' }}>
                    {triggers.map(trigger => <span class="vp-trigger">{trigger}</span>)}
                  </div>
                </Show>
                <span class="vp-bar-row" style={{ opacity: .9, 'font-size': '10px', 'flex-wrap': 'wrap' }}>
                  <Show when={!props.ascii}>
                    <img
                      class={`vp-stage-boss${last && props.strike.killed ? ' is-down' : ''}`}
                      src={bossSpriteDataUrl(props.strike.bossDepth ?? 1)}
                      width="24"
                      height="24"
                      alt=""
                    />
                  </Show>
                  <Meter value={line.hpMax > 0 ? line.hp / line.hpMax : 0} color={last && props.strike.killed ? '#ffd66b' : '#ff8b9a'} width={72} />
                  <span style={{ color: FAINT }}>{`${line.hp}/${line.hpMax} HP`}</span>
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function petReactionOf(strike: NonNullable<PetState['lastStrike']>): string {
  if (strike.evolved || strike.leveled) return ' vp-react-sparkle'
  if (strike.escaped) return ' vp-react-droop'
  if (strike.killed || fightTripleCountOf(strike) > 0) return ' vp-react-hop'

  return ''
}

function PetSprite(props: { state: PetState; size: number }) {
  const key = () => (props.state.lastStrike === null ? 'idle' : strikeKeyOf(props.state, props.state.lastStrike))
  const reaction = () => (props.state.lastStrike === null ? '' : petReactionOf(props.state.lastStrike))
  const tier = () => streakTierOf(props.state.pet.record.streak)

  return (
    <Show when={key()} keyed>
      {(_key: string) => (
        <span class={`vp-pet-react${reaction()}${tier() > 0 ? ` vp-streak-${tier()}` : ''}`}>
          <img class="vp-pet-sprite" src={petSpriteDataUrl(props.state.pet.species, props.state.pet.stage)} width={props.size} height={props.size} alt="" />
        </span>
      )}
    </Show>
  )
}

function BossSprite(props: { state: PetState; size: number }) {
  const key = () => {
    const strike = props.state.lastStrike

    return `${strike === null ? 'idle' : strikeKeyOf(props.state, strike)}:${props.state.boss.hp}:${props.state.boss.depth}`
  }
  const hit = () => props.state.lastStrike !== null && props.state.boss.hp > 0
  const low = () => props.state.boss.hp > 0 && props.state.boss.hp / Math.max(1, props.state.boss.maxHp) <= 0.25

  return (
    <Show when={key()} keyed>
      {(_key: string) => (
        <span class={hit() ? 'vp-boss-shake' : undefined}>
          <img
            class={`vp-boss-sprite${low() ? ' is-low' : ''}`}
            src={bossSpriteDataUrl(props.state.boss.depth)}
            width={props.size}
            height={props.size}
            alt=""
          />
        </span>
      )}
    </Show>
  )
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

function momentClassOf(moment: Moment | null): string {
  return moment !== null && moment.kind === 'boss-down' && moment.champion ? ' vp-champion-down' : ''
}

function highlightFg(highlight: FightHighlight): string {
  if (highlight.kind === 'triple' || highlight.kind === 'jackpot') return '#ffd66b'
  if (highlight.kind === 'medal') return '#c6a8ff'
  if (highlight.kind === 'warm-up') return '#ffd66b'

  return '#8ee6a8'
}

function verdictFg(verdict: CharmVerdict): string {
  if (verdict === 'upgrade') return '#8ee6a8'
  if (verdict === 'first') return '#ffd66b'
  if (verdict === 'sidegrade') return '#8fc7ff'

  return '#a89bb8'
}

function bossLineOf(state: PetState, showGlyph = true, showRetry = true): string {
  const sigil = showGlyph ? `${bossGlyph(state.boss.name, state.options.glyphs === 'ascii')} ` : ''
  const rank = state.boss.champion ? ' · CHAMPION' : state.boss.elite ? ' · ELITE' : ''
  const crown = state.boss.champion ? '👑 ' : ''
  const retry = showRetry && state.boss.retry ? ' · REMATCH' : ''

  return `${crown}${sigil}${bossDisplayNameOf(state.boss.depth)}${rank}${retry}`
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

function EquippedCharm(props: { charm: PetState['charm']; empty?: string; avgSpin?: number }) {
  return (
    <Show
      when={props.charm}
      fallback={(
        <div style={{ border: '1px dashed rgba(255,255,255,.16)', 'border-radius': '10px', padding: '7px 9px', color: FAINT, 'font-size': '11px' }}>
          {props.empty ?? 'Empty charm slot · defeat a boss to find one.'}
        </div>
      )}
    >
      {(charm: () => NonNullable<PetState['charm']>) => {
        const tone = rarityTone(charm().rarity)
        const boonId = charm().boon
        const boon = boonId === null ? null : boonOf(boonId)

        return (
          <details
            class={charm().rarity === 'mythic' ? 'vp-equipped vp-mythic' : 'vp-equipped'}
            style={{ 'border-color': tone.border, background: tone.background, 'box-shadow': tone.glow ?? 'none' }}
          >
            <summary title="Show charm rules, drop chance and average spin">
              <span class="vp-equipped-tag">Equipped</span>
              <strong style={{ color: tone.color, 'font-size': '12px' }}>{charm().name}</strong>
              <span style={{ color: tone.color, 'font-size': '10px', 'letter-spacing': '.1em', 'text-transform': 'uppercase', 'white-space': 'nowrap' }}>
                {`${charm().rarity}${charm().tier > 1 ? ` · cycle ${charm().tier}` : ''}`}
              </span>
              <span style={{ color: '#8fc7ff', 'font-size': '11px' }}>
                {`${charmAbilityTextOf(charm())}${boon === null ? '' : ` · ${boon.name}`}`}
              </span>
            </summary>
            <div class="vp-equipped-body">
              {charmAbilitiesOf(charm()).map(id => (
                <div style={{ color: '#8fc7ff', 'font-size': '11px' }}>
                  {`${abilityOf(id).name}: ${abilityOf(id).rule}`}
                </div>
              ))}
              {boon === null ? null : (
                <div style={{ color: '#ffd66b', 'font-size': '11px' }}>
                  {`${boon.name}: ${boon.rule}`}
                </div>
              )}
              <div style={{ color: '#a89bb8', 'font-size': '11px' }}>{charm().effect}</div>
              <div style={{ color: FAINT, 'font-size': '10px' }}>
                {`rarity ${chanceText(charm().dropChance)} · ${oneInText(charm().dropChance)} drops${props.avgSpin === undefined ? '' : ` · avg spin ${props.avgSpin} dmg`}`}
              </div>
            </div>
          </details>
        )
      }}
    </Show>
  )
}

function PetBand(props: { state: PetState | null }) {
  return (
    <>
      <style>{GUI_CSS}</style>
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
              <Show
                when={state().options.glyphs !== 'ascii'}
                fallback={<strong style={{ color: stageFg(state().pet.stage) }}>{`${petMark(state())} ${petTitleOf(state())}`}</strong>}
              >
                <strong style={{ display: 'inline-flex', 'align-items': 'center', gap: '5px', color: stageFg(state().pet.stage) }}>
                  <PetSprite state={state()} size={22} />
                  {petTitleOf(state())}
                </strong>
              </Show>
              <span style={{ opacity: .72 }}>{`Lv.${state().pet.level} · power ${state().pet.power}`}</span>
              <Show when={state().pet.evolutions > 0}>
                <span style={{ color: '#ffd66b' }}>{`Evolve ${state().pet.evolutions} · +${evolveBonusPercentOf(state().pet.evolutions)}%`}</span>
              </Show>
              <Show when={state().pet.canEvolve}>
                <span class="vp-evolve-ready" style={{ color: '#ffd66b', 'font-weight': 700 }}>★ Evolve ready · resets to Lv.1</span>
              </Show>
              <Show when={streakTextOf(state().pet.record)}>
                {(streak: () => string) => <span style={{ color: '#ffd66b', 'font-weight': 700 }}>{streak()}</span>}
              </Show>
              <span class="vp-bar-row" style={{ opacity: .9 }}>
                <Meter value={state().pet.xp / state().pet.threshold} color="#8fc7ff" width={62} />
                <span>{`${state().pet.xp}/${state().pet.threshold} XP`}</span>
              </span>
              <span style={{ opacity: .3 }}>·</span>
              <span style={{ display: 'inline-flex', 'align-items': 'center', gap: '3px', color: state().boss.elite ? '#ffd66b' : '#f4eef8' }}>
                <Show when={state().options.glyphs !== 'ascii'}>
                  <BossSprite state={state()} size={16} />
                </Show>
                {bossLineOf(state(), state().options.glyphs === 'ascii')}
              </span>
              <span style={{ color: cycleAccentOf(state().boss.cycle), border: `1px solid ${cycleAccentOf(state().boss.cycle)}55`, 'border-radius': '999px', padding: '0 6px', 'font-size': '10px', 'letter-spacing': '.06em', 'font-weight': 700, opacity: .9 }}>
                {`Cycle ${state().boss.cycle}`}
              </span>
              <span class="vp-bar-row" style={{ opacity: .9 }}>
                <Meter value={state().boss.hp / state().boss.maxHp} color={bossHpColor(state().boss)} width={68} />
                <span>{`${state().boss.hp}/${state().boss.maxHp}`}</span>
              </span>
              <span style={{ color: hitsLeftIn(state()) === 1 ? '#ffd66b' : '#a89bb8', 'font-weight': hitsLeftIn(state()) === 1 ? 700 : undefined }}>
                {hitsTextOf(state())}
              </span>
              <span style={{ color: winToneOf(state().winChance) }}>{`win ${winPercentOf(state().winChance)}%`}</span>
              <span style={{ opacity: .65 }}>{`${Math.max(0, state().boss.limit - state().boss.hits)} spins left`}</span>
            </div>
            <Show when={state().drop}>
              {(drop: () => NonNullable<PetState['drop']>) => {
                const change = charmChangeOf(drop(), state().charm)

                return (
                  <div class="vp-drop-in" style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '7px', 'font-size': '11px', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '2px' }}>
                    <strong style={{ color: rarityTone(drop().rarity).color }}>{`NEW ${drop().rarity.toUpperCase()} CHARM${drop().tier > 1 ? ` · CYCLE ${drop().tier}` : ''}`}</strong>
                    <span style={{ color: '#f4eef8' }}>{drop().name}</span>
                    <span style={{ color: verdictFg(change.verdict), 'font-weight': 700 }}>{`${change.label}${change.deltaText === '' ? '' : ` · ${change.deltaText}`}`}</span>
                    <Show when={state().winPreview}>
                      {(preview: () => NonNullable<PetState['winPreview']>) => <span style={{ color: '#8ee6a8' }}>{winPreviewTextOf(preview())}</span>}
                    </Show>
                    <Show when={state().queuedTurns > 0}>
                      <span style={{ color: '#ffd66b', 'font-weight': 700 }}>{queuedCountTextOf(state().queuedTurns)}</span>
                    </Show>
                  </div>
                )
              }}
            </Show>
            <Show when={state().lastStrike}>
              {(strike: () => NonNullable<PetState['lastStrike']>) => (
                <div style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '8px', 'font-size': '11px', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '2px' }}>
                  <Show when={strike().moment ? momentTextOf(strike().moment!) : null} keyed>
                    {(text: string) => (
                      <span
                        class={`vp-band-moment${momentClassOf(strike().moment)}`}
                        style={{ color: momentFg(strike().moment!), 'font-weight': 700 }}
                      >
                        {text}
                      </span>
                    )}
                  </Show>
                  <Show when={closeEscapeOf(state())}>
                    <span class="vp-so-close">SO CLOSE</span>
                  </Show>
                  <span style={{ color: '#ffd66b', 'font-weight': 700 }}>{fightSummaryOf(strike())}</span>
                  <Show when={strikeKeyOf(state(), strike())} keyed>
                    {(_key: string) => (
                      <span style={{ display: 'inline-flex', 'align-items': 'center', gap: '4px' }}>
                        <span style={{ color: FAINT, 'font-size': '10px', 'letter-spacing': '.05em' }}>last</span>
                        <SlotWindow
                          reels={lastReelsOf(strike())}
                          style={strike().style}
                          ascii={state().options.glyphs === 'ascii'}
                          size="compact"
                        />
                      </span>
                    )}
                  </Show>
                  {fightHighlightsOf(strike()).map(highlight => (
                    <span class={highlight.kind === 'jackpot' ? 'vp-jackpot' : undefined} style={{ color: highlightFg(highlight), 'font-weight': 800 }}>
                      {highlight.text}
                    </span>
                  ))}
                  <span style={{ color: FAINT }}>{`+${strike().xp} XP`}</span>
                  <Show when={strike().leveled ? `${strikeKeyOf(state(), strike())}:${state().pet.level}` : null} keyed>
                    {(_key: string) => <span class="vp-level-up">{`LEVEL UP · Lv.${state().pet.level}`}</span>}
                  </Show>
                  <Show when={fightNotesOf(strike())}>
                    {(note: () => string) => <span style={{ color: '#8fc7ff', 'font-weight': 700 }}>{note()}</span>}
                  </Show>
                </div>
              )}
            </Show>
          </div>
        )}
      </Show>
    </>
  )
}

function StarterCard(props: {
  state: PetState
  onSpecies: (species: PetSpecies) => void
  onName: (name: string) => void
}) {
  const [name, setName] = createSignal('')

  const submit = (event: Event): void => {
    event.preventDefault()
    const clean = name().trim()

    if (clean === '') return

    props.onName(clean)
    setName('')
  }

  return (
    <div class="vp-starter" style={{ display: 'flex', 'flex-direction': 'column', gap: '8px', border: '1px solid rgba(255,214,107,.35)', background: 'rgba(255,214,107,.06)', 'border-radius': '12px', padding: '10px 11px' }}>
      <div style={{ color: '#ffd66b', 'font-weight': 800, 'font-size': '13px' }}>Make a new friend</div>
      <div style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap' }}>
        {PET_SPECIES.map(species => {
          const selected = props.state.pet.species === species

          return (
            <button
              type="button"
              class="vp-species"
              aria-pressed={selected}
              style={{
                ...buttonStyle(),
                display: 'inline-flex',
                'align-items': 'center',
                gap: '5px',
                border: selected ? '1px solid rgba(255,214,107,.8)' : '1px solid rgba(255,255,255,.14)',
                background: selected ? 'rgba(255,214,107,.12)' : 'rgba(255,255,255,.04)',
                color: selected ? '#ffd66b' : 'inherit',
              }}
              onClick={() => props.onSpecies(species)}
            >
              <img class="vp-pet-sprite" src={petSpriteDataUrl(species, 'baby')} width="24" height="24" alt="" />
              {PET_LOOK[species].label}
            </button>
          )
        })}
      </div>
      <form onSubmit={submit} style={{ display: 'flex', gap: '6px', 'flex-wrap': 'wrap' }}>
        <input
          class="vp-name-input"
          type="text"
          value={name()}
          maxLength={20}
          placeholder={props.state.pet.name === '' ? 'Name your pet (optional)' : `Named ${props.state.pet.name}`}
          onInput={event => setName(event.currentTarget.value)}
        />
        <button type="submit" style={buttonStyle()}>{props.state.pet.name === '' ? 'Name it' : 'Rename'}</button>
      </form>
      <div style={{ color: '#8fc7ff', 'font-size': '11px' }}>Do one work turn to start. Your first fight is a warm-up win with a rare or better charm.</div>
    </div>
  )
}

function PetPillMenu(props: {
  state: PetState | null
  close: () => void
  onEquip: () => void
  onFuse: () => void
  onRedraw: () => void
  onEvolve: () => void
  onOpen: () => void
  onSpecies: (species: PetSpecies) => void
}) {
  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '7px', padding: '10px 11px', 'min-width': '250px', 'max-width': '340px', 'font-size': '12px', 'line-height': 1.45 }}>
      <Show when={props.state} fallback={<span style={{ color: FAINT }}>Loading Side Quest.</span>}>
        {(ready: () => PetState) => {
          const current = ready()
          const change = current.drop === null ? null : charmChangeOf(current.drop, current.charm)

          return (
            <>
              <strong style={{ color: stageFg(current.pet.stage), 'font-size': '13px' }}>
                {`${petTitleOf(current)} · Lv.${current.pet.level}`}
              </strong>
              <div style={{ color: '#a89bb8' }} title={current.boss.intro}>
                {`${bossDisplayNameOf(current.boss.depth)} · ${current.boss.hp}/${current.boss.maxHp} HP · win ${winPercentOf(current.winChance)}%`}
              </div>
              <div style={{ color: current.boss.champion ? '#ffd66b' : '#8fc7ff', 'font-size': '11px' }}>
                {`${current.boss.trait.name} · ${current.boss.trait.rule}${current.boss.retry ? ' (rematch +2 spins)' : ''} · ${Math.max(0, current.boss.limit - current.boss.hits)} spins left`}
              </div>
              <Show when={streakTextOf(current.pet.record)}>
                {(streak: () => string) => <div style={{ color: '#ffd66b', 'font-weight': 800 }}>{streak()}</div>}
              </Show>

              <Show when={current.pet.canChangeSpecies}>
                <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '6px' }}>
                  <div style={{ color: '#ffd66b', 'font-weight': 700 }}>Pick your companion:</div>
                  <div style={{ display: 'flex', gap: '5px', 'flex-wrap': 'wrap' }}>
                    {PET_SPECIES.map(species => (
                      <button
                        type="button"
                        style={buttonStyle()}
                        onClick={() => {
                          props.onSpecies(species)
                          props.close()
                        }}
                      >
                        {PET_LOOK[species].label}
                      </button>
                    ))}
                  </div>
                  <div style={{ color: FAINT, 'font-size': '11px' }}>Name it with /pets name Mochi · first fight is a warm-up win.</div>
                </div>
              </Show>

              <Show when={!current.pet.canChangeSpecies && current.drop !== null && change !== null}>
                {() => {
                  const drop = current.drop
                  const pending = change

                  if (drop === null || pending === null) return null

                  return (
                    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '4px', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '6px' }}>
                      <strong style={{ color: rarityTone(drop.rarity).color }}>{`NEW ${drop.rarity.toUpperCase()} CHARM · ${drop.name}`}</strong>
                      <div style={{ color: verdictFg(pending.verdict), 'font-weight': 700 }}>
                        {`${pending.label}${pending.deltaText === '' ? '' : ` · ${pending.deltaText}`}`}
                      </div>
                      <div style={{ color: '#8fc7ff' }}>
                        {`${charmAbilityTextOf(drop)} · ${drop.effect}`}
                      </div>
                      <Show when={current.spinPreview}>
                        {(preview: () => NonNullable<PetState['spinPreview']>) => <div style={{ color: '#8ee6a8' }}>{spinPreviewTextOf(preview())}</div>}
                      </Show>
                      <Show when={current.winPreview}>
                        {(preview: () => NonNullable<PetState['winPreview']>) => <div style={{ color: '#8ee6a8' }}>{winPreviewTextOf(preview())}</div>}
                      </Show>
                      <div style={{ display: 'flex', gap: '5px', 'flex-wrap': 'wrap' }}>
                        <button
                          type="button"
                          style={buttonStyle()}
                          title={current.charm === null ? 'Equip this charm.' : `Equip this charm. Your old charm fuses for +${current.charm.fuse} power.`}
                          onClick={() => { props.onEquip(); props.close() }}
                        >
                          Equip
                        </button>
                        <button
                          type="button"
                          style={{ ...buttonStyle(), border: '1px solid rgba(255,214,107,.45)', color: '#ffd66b' }}
                          title={`Fuse for +${drop.fuse} permanent power. Your equipped charm stays.`}
                          onClick={() => { props.onFuse(); props.close() }}
                        >
                          {`Fuse +${drop.fuse}`}
                        </button>
                        {drop.redrawn
                          ? <span style={{ color: FAINT, 'font-size': '11px', 'align-self': 'center' }} title="This charm was already redrawn.">Redraw used</span>
                          : <button type="button" style={buttonStyle()} title="Swap for a new charm of the same rarity, once" onClick={() => { props.onRedraw(); props.close() }}>Redraw</button>}
                      </div>
                      <Show when={current.queuedTurns > 0}>
                        <div style={{ color: '#ffd66b' }}>{queuedCountTextOf(current.queuedTurns)}</div>
                      </Show>
                    </div>
                  )
                }}
              </Show>

              <Show when={!current.pet.canChangeSpecies && current.drop === null && current.pet.canEvolve}>
                <div style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'flex-wrap': 'wrap', 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '6px' }}>
                  <button type="button" style={{ ...buttonStyle(), border: '1px solid rgba(255,214,107,.5)', color: '#ffd66b' }} onClick={() => { props.onEvolve(); props.close() }}>
                    {`Evolve · Star ${current.pet.evolutions + 1}`}
                  </button>
                  <span style={{ color: FAINT, 'font-size': '11px' }}>+10% damage forever</span>
                </div>
              </Show>

              <div style={{ display: 'flex', gap: '5px', 'flex-wrap': 'wrap' }}>
                <button type="button" style={buttonStyle()} onClick={() => { props.onOpen(); props.close() }}>Open pet panel</button>
              </div>

              <Show when={current.lastStrike}>
                {(strike: () => NonNullable<PetState['lastStrike']>) => (
                  <div style={{ 'border-top': '1px solid rgba(255,255,255,.08)', 'padding-top': '5px', color: '#a89bb8', 'font-size': '11px' }}>
                    <Show when={strike().moment}>
                      {(moment: () => Moment) => <div style={{ color: momentFg(moment()), 'font-weight': 700 }}>{momentTextOf(moment())}</div>}
                    </Show>
                    <div>{`${fightSummaryOf(strike())} · +${strike().xp} XP`}</div>
                    <Show when={fightHighlightsOf(strike()).length > 0}>
                      <div style={{ color: '#c6a8ff', 'font-weight': 700 }}>{fightHighlightsOf(strike()).map(highlight => highlight.text).join(' · ')}</div>
                    </Show>
                  </div>
                )}
              </Show>
            </>
          )
        }}
      </Show>
    </div>
  )
}

function PetPanel(props: {
  state: PetState | null
  onEquip: () => void
  onFuse: () => void
  onRedraw: () => void
  onEvolve: () => void
  onSpecies: (species: PetSpecies) => void
  onName: (name: string) => void
}) {
  const [replayNonce, setReplayNonce] = createSignal(0)

  return (
    <div style={{ padding: '14px', display: 'flex', 'flex-direction': 'column', gap: '6px', 'min-width': 0 }}>
      <style>{GUI_CSS}</style>
      <strong style={{ 'font-size': '15px' }}>Side Quest</strong>
      <Show when={props.state} fallback={<span style={{ opacity: .6 }}>Loading Side Quest.</span>}>
        {(state: () => PetState) => (
          <>
            <div style={{ height: '3px', margin: '-14px -14px 2px', 'border-radius': '12px 12px 0 0', background: `linear-gradient(90deg, ${cycleAccentOf(state().boss.cycle)}, transparent 72%)`, opacity: .85 }} />
            <Show when={state().greeting}>
              {(greeting: () => string) => <div style={{ color: '#8fc7ff', 'font-size': '12px' }}>{greeting()}</div>}
            </Show>
            <Show when={state().pet.canChangeSpecies}>
              <StarterCard state={state()} onSpecies={props.onSpecies} onName={props.onName} />
            </Show>
            <div style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'min-width': 0 }}>
              <div style={{ width: '44px', height: '44px', 'border-radius': '12px', border: `1px solid ${stageFg(state().pet.stage)}55`, background: 'rgba(255,255,255,.035)', display: 'grid', 'place-items': 'center', flex: '0 0 auto' }}>
                <Show
                  when={state().options.glyphs !== 'ascii'}
                  fallback={<span style={{ color: stageFg(state().pet.stage), 'font-size': '20px' }}>{petMark(state())}</span>}
                >
                  <PetSprite state={state()} size={36} />
                </Show>
              </div>
              <strong style={{ color: stageFg(state().pet.stage), 'font-size': '14px', overflow: 'hidden', 'text-overflow': 'ellipsis', 'white-space': 'nowrap' }}>
                {petTitleOf(state())}
              </strong>
              <span style={{ color: stageFg(state().pet.stage), border: `1px solid ${stageFg(state().pet.stage)}`, 'border-radius': '999px', padding: '1px 6px', 'font-size': '10px', 'letter-spacing': '.08em', 'text-transform': 'uppercase' }}>
                {state().pet.stage}
              </span>
            </div>
            <div class="vp-bar-row" style={{ opacity: .85, 'font-size': '12px' }}>
              <span>{`Lv.${state().pet.level} · power ${state().pet.power}`}</span>
              <Meter value={state().pet.xp / state().pet.threshold} color="#8fc7ff" width={84} />
              <span>{`${state().pet.xp}/${state().pet.threshold} XP`}</span>
            </div>
            <Show when={state().pet.evolvedPower > 0 || state().pet.keepsakes > 0}>
              <div style={{ color: '#ffd66b', 'font-size': '11px' }}>
                {[
                  state().pet.evolvedPower > 0 ? `Evolved +${state().pet.evolvedPower}` : '',
                  state().pet.keepsakes > 0 ? `Fused +${state().pet.keepsakes}` : '',
                ].filter(Boolean).join(' · ')}
              </div>
            </Show>
            {evolveStatusTextOf(state()) === ''
              ? null
              : (
                <div class={state().pet.canEvolve ? 'vp-evolve-ready' : undefined} style={{ color: state().pet.canEvolve || state().pet.evolutions > 0 ? '#ffd66b' : FAINT, 'font-size': '11px', 'font-weight': state().pet.canEvolve ? 700 : undefined }}>
                  {evolveStatusTextOf(state())}
                </div>
              )}
            <Show when={streakTextOf(state().pet.record)}>
              {(streak: () => string) => <div style={{ color: '#ffd66b', 'font-size': '11px', 'font-weight': 800 }}>{streak()}</div>}
            </Show>
            <Show when={state().mood}>
              {(mood: () => string) => <div style={{ color: '#8fc7ff', 'font-size': '12px', 'font-style': 'italic' }}>{mood()}</div>}
            </Show>
            <Show when={state().pet.canEvolve}>
              <div style={{ display: 'flex', 'align-items': 'center', gap: '8px', 'flex-wrap': 'wrap' }}>
                <button
                  type="button"
                  class="vp-evolve-ready"
                  style={{ ...buttonStyle(), border: '1px solid rgba(255,214,107,.5)', color: '#ffd66b' }}
                  title="Adds +10% damage forever. Back to Lv.1 Baby; keeps boss, charm and fused power."
                  onClick={props.onEvolve}
                >
                  {`Evolve · Star ${state().pet.evolutions + 1}`}
                </button>
              </div>
            </Show>
            <div class={state().boss.champion ? 'vp-champion vp-boss-card' : 'vp-boss-card'} title={state().boss.intro} style={{ position: 'relative', border: state().boss.elite ? '1px solid rgba(255,214,107,.35)' : '1px solid rgba(255,255,255,.08)', 'border-radius': '12px', padding: '9px 11px', background: state().boss.champion ? 'rgba(255,214,107,.08)' : state().boss.elite ? 'rgba(255,214,107,.05)' : 'rgba(255,255,255,.025)', 'margin-top': '2px' }}>
              <Show when={`${state().boss.hp}:${state().boss.depth}`} keyed>
                {(_key: string) => <span class="vp-hit-flash" />}
              </Show>
              <div style={{ display: 'flex', 'justify-content': 'space-between', gap: '8px', 'align-items': 'center' }}>
                <span style={{ display: 'inline-flex', 'align-items': 'center', gap: '6px', 'min-width': 0 }}>
                  <Show when={state().options.glyphs !== 'ascii'}>
                    <BossSprite state={state()} size={30} />
                  </Show>
                  <strong style={{ color: state().boss.elite ? '#ffd66b' : '#f4eef8', 'font-size': '13px' }}>
                    {bossLineOf(state(), state().options.glyphs === 'ascii', false)}
                  </strong>
                </span>
                <Show when={state().boss.retry}>
                  <span class="vp-rematch" title="Same boss. Rematch gives +2 spins.">REMATCH +2</span>
                </Show>
              </div>
              <div class="vp-ladder-row">
                <CycleLadder cycle={state().boss.cycle} depth={state().boss.depth} />
                <span style={{ color: cycleAccentOf(state().boss.cycle), 'font-size': '10px', 'font-weight': 700, 'white-space': 'nowrap' }}>
                  {`Cycle ${state().boss.cycle} · boss ${state().boss.depth}`}
                </span>
              </div>
              <div style={{ color: state().boss.champion ? '#ffd66b' : '#8fc7ff', 'font-size': '11px', 'margin-top': '3px' }}>
                {`${state().boss.trait.name} · ${state().boss.trait.rule}`}
              </div>
              <div class="vp-bar-row" style={{ opacity: .9, 'font-size': '12px', 'margin-top': '4px' }}>
                <Meter value={state().boss.hp / state().boss.maxHp} color={bossHpColor(state().boss)} width={104} />
                <span>{`${state().boss.hp}/${state().boss.maxHp} · ${hitsTextOf(state())}`}</span>
              </div>
              <div style={{ color: FAINT, 'font-size': '10px', 'margin-top': '2px' }}>
                <span style={{ color: winToneOf(state().winChance), 'font-weight': 700 }}>{`Win chance ${winPercentOf(state().winChance)}%`}</span>
                {` · ${Math.max(0, state().boss.limit - state().boss.hits)} spins left`}
              </div>
              <Show when={bossMilestoneOf(state().boss.depth, state().boss.champion)}>
                {(line: () => string) => <div style={{ color: state().boss.champion ? '#ffd66b' : '#8fc7ff', 'font-size': '11px', 'margin-top': '3px' }}>{line()}</div>}
              </Show>
            </div>
            <Show when={championDownOf(state()) ? momentTextOf(championDownOf(state())!) : null} keyed>
              {(_text: string) => {
                const moment = championDownOf(state())

                if (moment === null) return null

                return (
                  <div class="vp-splash">
                    <div style={{ color: '#ffd66b', 'font-size': '10px', 'letter-spacing': '.14em', 'text-transform': 'uppercase', 'font-weight': 700 }}>
                      Cycle champion down
                    </div>
                    <div style={{ color: '#fff6d6', 'font-size': '14px', 'font-weight': 800 }}>
                      {`${moment.boss} fell · Cycle ${moment.cycle + 1} begins`}
                    </div>
                    <div style={{ color: '#f4eef8', 'font-size': '11px' }}>
                      {`Charms from Cycle ${moment.cycle + 1} are stronger${moment.mythic === null ? '' : ` · MYTHIC! ${moment.mythic}`}`}
                    </div>
                  </div>
                )
              }}
            </Show>
            <EquippedCharm charm={state().charm} avgSpin={state().avgSpin} />
            <Show when={state().lastStrike}>
              {(strike: () => NonNullable<PetState['lastStrike']>) => (
                <>
                  <Show when={bannerMomentOf(state()) ? momentTextOf(bannerMomentOf(state())!) : null} keyed>
                    {(text: string) => (
                      <div class="vp-band-moment" style={{ display: 'flex', 'align-items': 'center', gap: '6px', 'flex-wrap': 'wrap', color: momentFg(bannerMomentOf(state())!), 'font-weight': 700, 'letter-spacing': '.04em', 'font-size': '12px' }}>
                        {text}
                        <Show when={closeEscapeOf(state())}>
                          <span class="vp-so-close">SO CLOSE</span>
                        </Show>
                      </div>
                    )}
                  </Show>
                  <div style={{ display: 'flex', 'flex-wrap': 'wrap', 'align-items': 'center', gap: '4px 7px', 'font-size': '12px' }}>
                    <Show when={strike().rounds.length === 0}>
                      <span style={{ color: '#ffd66b', 'font-weight': 700 }}>{`Last: ${fightSummaryOf(strike())}`}</span>
                    </Show>
                    {fightHighlightsOf(strike())
                      .filter(highlight => strike().rounds.length === 0 || (highlight.kind !== 'jackpot' && highlight.kind !== 'triple'))
                      .map(highlight => (
                        <span class={highlight.kind === 'jackpot' ? 'vp-jackpot' : undefined} style={{ color: highlightFg(highlight), 'font-weight': 800 }}>
                          {highlight.text}
                        </span>
                      ))}
                    <span style={{ color: strike().killed ? '#8ee6a8' : strike().escaped ? '#ffd66b' : '#a89bb8' }}>{`+${strike().xp} XP`}</span>
                    <Show when={strike().leveled ? `${strikeKeyOf(state(), strike())}:${state().pet.level}` : null} keyed>
                      {(_key: string) => <span class="vp-level-up">{`LEVEL UP · Lv.${state().pet.level}`}</span>}
                    </Show>
                    <button
                      type="button"
                      class="vp-replay"
                      title="Replay the fight spins"
                      onClick={() => setReplayNonce(nonce => nonce + 1)}
                    >
                      ↻ Replay
                    </button>
                  </div>
                  <Show when={strike().rounds.length > 0}>
                    <Show when={`${strikeKeyOf(state(), strike())}:${replayNonce()}`} keyed>
                      {(_key: string) => (
                        <button
                          type="button"
                          class="vp-stage-click"
                          title="Click to replay"
                          aria-label="Replay the fight spins"
                          onClick={() => setReplayNonce(nonce => nonce + 1)}
                        >
                          <SlotStage strike={strike()} ascii={state().options.glyphs === 'ascii'} />
                        </button>
                      )}
                    </Show>
                  </Show>
                  <Show when={strike().rounds.length === 0 ? fightNotesOf(strike()) : null}>
                    {(note: () => string) => <div style={{ color: '#8fc7ff', 'font-size': '11px', 'font-weight': 700 }}>{note()}</div>}
                  </Show>
                </>
              )}
            </Show>
            <Show when={state().drop}>
              {(drop: () => NonNullable<PetState['drop']>) => {
                const oldCharm = state().charm
                const change = charmChangeOf(drop(), oldCharm)
                const boonId = drop().boon
                const boon = boonId === null ? null : boonOf(boonId)
                const showRules = oldCharm === null || change.abilityChange !== null || change.boonChange !== null
                const rules = [
                  ...charmAbilitiesOf(drop()).map(id => `${abilityOf(id).name}: ${abilityOf(id).rule}`),
                  ...(boon === null ? [] : [`${boon.name}: ${boon.rule}`]),
                ]

                const sparkCount = drop().rarity === 'mythic' ? 8 : 5

                return (
                  <div class={`vp-drop-in vp-rarity-${drop().rarity}`} style={{ display: 'flex', 'flex-direction': 'column', gap: '5px', 'margin-top': '3px' }}>
                    <Show when={drop().rarity === 'epic' || drop().rarity === 'mythic'}>
                      <span class={`vp-burst${drop().rarity === 'mythic' ? ' is-mythic' : ''}`} aria-hidden="true">
                        {Array.from({ length: sparkCount }, (_, index) => (
                          <i style={{ transform: `rotate(${Math.round((360 / sparkCount) * index)}deg)` }}><b /></i>
                        ))}
                      </span>
                    </Show>
                    <div class="vp-drop-head">
                      <strong style={{ color: rarityTone(drop().rarity).color, 'font-size': '11px', 'letter-spacing': '.08em', 'text-transform': 'uppercase' }}>
                        {`New ${drop().rarity} charm${drop().tier > 1 ? ` · cycle ${drop().tier}` : ''}`}
                      </strong>
                      <span style={{ color: verdictFg(change.verdict), 'font-size': '11px', 'font-weight': 700 }}>{change.label}</span>
                    </div>
                    <div style={{ display: 'flex', 'align-items': 'baseline', gap: '7px', 'flex-wrap': 'wrap', 'font-size': '12px' }}>
                      <strong style={{ color: rarityTone(drop().rarity).color }}>{drop().name}</strong>
                      <span style={{ color: '#8fc7ff', 'font-size': '11px' }}>
                        {`${charmAbilityTextOf(drop())}${drop().boon === null ? '' : ` · ${charmBoonTextOf(drop())} boon`}`}
                      </span>
                    </div>
                    <Show when={oldCharm === null || change.deltas.length > 0 || change.abilityChange !== null || change.boonChange !== null}>
                      <div style={{ display: 'flex', 'flex-wrap': 'wrap', gap: '5px 9px', 'font-size': '11px' }}>
                        <Show when={oldCharm === null}>
                          <span style={{ color: '#a89bb8' }}>{drop().effect}</span>
                        </Show>
                        {change.deltas.map(delta => (
                          <span style={{ color: delta.value > 0 ? '#8ee6a8' : '#ff8b9a', 'font-weight': 700 }}>{delta.text}</span>
                        ))}
                        <Show when={change.abilityChange}>{(line: () => string) => <span style={{ color: '#8fc7ff' }}>{line()}</span>}</Show>
                        <Show when={change.boonChange}>{(line: () => string) => <span style={{ color: '#ffd66b' }}>{line()}</span>}</Show>
                      </div>
                    </Show>
                    <Show when={showRules && rules.length > 0}>
                      <div style={{ color: '#a89bb8', 'font-size': '11px' }}>{rules.join(' · ')}</div>
                    </Show>
                    <Show when={state().spinPreview}>
                      {(preview: () => NonNullable<PetState['spinPreview']>) => (
                        <div style={{ color: '#8ee6a8', 'font-size': '11px' }}>{spinPreviewTextOf(preview())}</div>
                      )}
                    </Show>
                    <Show when={state().winPreview}>
                      {(preview: () => NonNullable<PetState['winPreview']>) => (
                        <div style={{ color: '#8ee6a8', 'font-size': '11px' }}>{winPreviewTextOf(preview())}</div>
                      )}
                    </Show>
                    <div style={{ display: 'flex', gap: '7px', 'flex-wrap': 'wrap', 'align-items': 'center' }}>
                      <button
                        type="button"
                        style={{ ...buttonStyle(), border: '1px solid rgba(143,199,255,.35)', color: '#8fc7ff' }}
                        title={oldCharm === null ? 'Equip this charm.' : `Equip this charm. Your old charm fuses for +${oldCharm.fuse} power.`}
                        onClick={props.onEquip}
                      >
                        Equip
                      </button>
                      <button
                        type="button"
                        style={{ ...buttonStyle(), border: '1px solid rgba(255,214,107,.45)', color: '#ffd66b' }}
                        title={`Fuse for +${drop().fuse} permanent power. Your equipped charm stays.`}
                        onClick={props.onFuse}
                      >
                        {`Fuse +${drop().fuse}`}
                      </button>
                      {drop().redrawn
                        ? <span style={{ color: FAINT, 'font-size': '11px' }} title="This charm was already redrawn.">Redraw used</span>
                        : (
                          <button
                            type="button"
                            style={buttonStyle()}
                            title="Swap for a new charm of the same rarity, once"
                            onClick={props.onRedraw}
                          >
                            Redraw
                          </button>
                        )}
                    </div>
                    <Show when={state().queuedTurns > 0}>
                      <div style={{ color: '#ffd66b', 'font-size': '11px' }}>{queuedHelpTextOf(state().queuedTurns)}.</div>
                    </Show>
                  </div>
                )
              }}
            </Show>
            <Show when={state().drop === null}>
              <Show when={state().lastStrike === null}>
                <div style={{ color: FAINT, 'font-size': '11px', 'line-height': 1.45 }}>
                  {'Work: edits 1 · failed tests 1 · passing tests 2 · commits/deletes 3 (cap 6). One charm slot: equip, fuse or redraw a drop once. Evolve at Lv.15 (+10% forever).'}
                </div>
              </Show>
            </Show>
          </>
        )}
      </Show>
    </div>
  )
}

export default Plugin.define({
  setup(ctx) {
    const [state, setState] = createSignal<PetState | null>(null)
    const pets = ctx.client.rpc(SideQuestRpc) as unknown as PetClient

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
        ctx.toast.show({ title: 'Side Quest', description: 'Open a session first', variant: 'default' })

        return
      }

      ctx.layout.open(`${ctx.id}:pets`, session)
    }

    const equip = async (): Promise<void> => {
      try {
        await pets.equip({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not equip the charm', variant: 'error' })
      }
    }

    const fuse = async (): Promise<void> => {
      try {
        await pets.fuse({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not fuse the charm', variant: 'error' })
      }
    }

    const redraw = async (): Promise<void> => {
      const current = state()

      if (current !== null && current.drop !== null && current.drop.redrawn) {
        ctx.toast.show({ title: 'Side Quest', description: 'This charm was already redrawn', variant: 'default' })

        return
      }

      try {
        await pets.redraw({})
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not redraw the charm', variant: 'error' })
      }
    }

    const evolve = async (): Promise<void> => {
      const current = state()

      if (current !== null && !current.pet.canEvolve) {
        ctx.toast.show({ title: 'Side Quest', description: 'You can Evolve at Elder Lv.15', variant: 'default' })

        return
      }

      try {
        await pets.evolve({})
        await refresh()
        const next = state()
        ctx.toast.show({
          title: 'Side Quest',
          description: next === null ? 'Evolved' : `★ Evolved · back to Lv.1 Baby · Star ${next.pet.evolutions} · +${evolveBonusPercentOf(next.pet.evolutions)}% damage`,
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not evolve the pet', variant: 'error' })
      }
    }

    const setPet = async (species: string): Promise<void> => {
      const current = state()

      if (current !== null && !current.pet.canChangeSpecies) {
        ctx.toast.show({ title: 'Side Quest', description: 'The look is set once work begins', variant: 'default' })

        return
      }

      try {
        await pets.pet({ species })
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not change the pet', variant: 'error' })
      }
    }

    const setName = async (name: string): Promise<void> => {
      try {
        await pets.name({ name })
        await refresh()
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not name the pet', variant: 'error' })
      }
    }

    const runDuel = async (code: string): Promise<void> => {
      try {
        const reply = await pets.duel({ code })

        if (!reply.ok) {
          ctx.toast.show({ title: 'Side Quest', description: reply.text, variant: 'default' })

          return
        }

        const copy = reply.link ?? reply.code ?? reply.text

        await ctx.system.copy(copy)
        ctx.toast.show({
          title: 'Side Quest',
          description: reply.link === null ? 'Duel code copied' : `Duel link copied · ${reply.summary}`,
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not run the duel', variant: 'error' })
      }
    }

    const showCard = async (footerOnly: boolean, linkOnly: boolean): Promise<void> => {
      try {
        const next = await pets.card({})
        const text = linkOnly ? (next.link ?? next.card) : footerOnly ? next.footer : next.card
        await ctx.system.copy(text)
        ctx.toast.show({
          title: 'Side Quest',
          description: linkOnly ? 'Link copied' : footerOnly ? 'Footer copied' : 'Card copied',
          variant: 'success',
        })
      } catch {
        ctx.toast.show({ title: 'Side Quest', description: 'Could not copy the card', variant: 'error' })
      }
    }

    ctx.add(ComposerPill, {
      id: 'band',
      order: 10,
      show: () => {
        const current = state()

        if (current === null) return { label: '🐾 Side Quest', title: 'Side Quest', run: open }

        const name = current.pet.name === '' ? petTitleOf(current) : current.pet.name
        const cue = current.drop !== null ? ' · charm ready' : current.pet.canEvolve ? ' · ★ Evolve' : ''

        return {
          label: `${petMark(current)} ${name} · Lv.${current.pet.level}${cue}`,
          title: current.drop !== null
            ? `Side Quest · ${petTitleOf(current)} Lv.${current.pet.level} · charm ready`
            : current.pet.canEvolve
              ? `Side Quest · ${petTitleOf(current)} Lv.${current.pet.level} · Evolve ready`
              : `Side Quest · ${petTitleOf(current)} Lv.${current.pet.level}`,
          tone: current.drop !== null || current.pet.canEvolve ? ('warning' as const) : undefined,
          run: open,
        }
      },
      menu: input => (
        <PetPillMenu
          state={state()}
          close={() => input.close()}
          onEquip={() => {
            void equip()
          }}
          onFuse={() => {
            void fuse()
          }}
          onRedraw={() => {
            void redraw()
          }}
          onEvolve={() => {
            void evolve()
          }}
          onOpen={open}
          onSpecies={species => {
            void setPet(species)
          }}
        />
      ),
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
          onRedraw={() => {
            void redraw()
          }}
          onEvolve={() => {
            void evolve()
          }}
          onSpecies={species => {
            void setPet(species)
          }}
          onName={name => {
            void setName(name)
          }}
        />
      ),
    })

    ctx.add(Command, {
      id: 'pets',
      title: 'Open Side Quest',
      group: 'Side Quest',
      section: 'session',
      bind: 'mod+alt+p',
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
            ctx.toast.show({ title: 'Side Quest', description: 'Pick cat, fox or owl', variant: 'default' })

            return
          }

          void setPet(species)
          return
        }

        if (verb === 'name') {
          const name = words.slice(1).join(' ')

          if (name === '') {
            ctx.toast.show({ title: 'Side Quest', description: 'Name your pet: /pets name <name>', variant: 'default' })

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
      title: 'Show the Side Quest card',
      group: 'Side Quest',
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
