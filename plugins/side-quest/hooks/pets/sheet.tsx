/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import { charmAbilityTextOf, charmBoonTextOf } from './abilities'
import { canEvolve, currentWinChanceOf, powerOf, spinPreviewOf, spinPreviewTextOf, winPreviewOf, winPreviewTextOf, winPercentOf } from './engine'
import { MAX_QUEUED_TURNS, bossDisplayNameOf, bossGlyph, bossIntroOf, bossMilestoneOf, bossSpinsLeftOf, bossTraitLineOf, cycleOf, hitsLeftOf } from './boss'
import { fightLineTextOf, spinHistoryLineTextOf, spinHistoryOf, streakTextOf } from './fight'
import { petMoodOf } from './mood'
import {
  chanceText,
  charmChangeOf,
  charmEffectText,
  fuseValueOf,
  rarityLabel,
  styleLabelOf,
  type CharmVerdict,
} from './loot'
import { momentTextOf, momentToneOf } from './moments'
import { PET_LOOK, PET_STAGE_ASCII, canChangeSpecies, evolveBonusPercentOf, evolutionMarkOf, nextStageAt, petGlyph, petTitleOf, stageOf, type PetStage } from './pet'
import { barOf } from './text'
import { charmDetailText, charmSummaryText } from './trophy'
import type { Options } from './settings'
import type { Charm, PetSave, PetSpecies, Strike } from './types'

export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type PetActions = {
  equip: () => void
  fuse: () => void
  redraw: () => void
  evolve: () => void
  pet: (species: PetSpecies) => void
}

const RARITY_COLORS: Record<Charm['rarity'], string> = {
  common: 'inactive',
  rare: 'suggestion',
  epic: 'merged',
  mythic: 'warning',
}

const VERDICT_COLORS: Record<CharmVerdict, string | undefined> = {
  first: 'warning',
  upgrade: 'success',
  sidegrade: 'suggestion',
  downgrade: 'inactive',
  same: 'inactive',
}

const STAGE_COLORS: Record<PetStage, string | undefined> = {
  baby: undefined,
  young: 'success',
  adult: 'suggestion',
  elder: 'warning',
}

function stageColorOf(save: PetSave): string | undefined {
  return STAGE_COLORS[stageOf(save.pet.level)]
}

function petMark(save: PetSave, options: Options): string {
  const ascii = options.glyphs === 'ascii'

  if (ascii) {
    const initial = save.pet.species.slice(0, 1).toUpperCase()

    return `${initial}${PET_STAGE_ASCII[stageOf(save.pet.level)]}${evolutionMarkOf(save.pet.evolutions, true)}`
  }

  return petGlyph(save.pet.species, save.pet.level, save.pet.evolutions)
}

function growthLineOf(save: PetSave): string {
  const growth = nextStageAt(save.pet.level) === null ? 'Evolve ready' : `next form Lv.${nextStageAt(save.pet.level)}`
  const powerParts: string[] = []

  if (save.pet.evolvedPower > 0) powerParts.push(`+${save.pet.evolvedPower} evolved`)
  if (save.pet.keepsakes > 0) powerParts.push(`+${save.pet.keepsakes} fused`)

  return `Evolve ${save.pet.evolutions} · ${growth}${powerParts.length === 0 ? '' : ` · ${powerParts.join(' · ')} power`}`
}

function queuedTurnTextOf(count: number): string {
  const full = count >= MAX_QUEUED_TURNS ? ' (full)' : ''
  const turns = `${count} work turn${count === 1 ? '' : 's'} waiting${full}`
  const play = count === 1 ? 'it' : 'them'

  return `${turns} · equip or fuse the charm to play ${play}`
}

function xpBarOf(save: PetSave, options: Options): string {
  return barOf(save.pet.xp / save.pet.threshold, 10, options.glyphs === 'ascii')
}

function bossBarOf(save: PetSave, options: Options): string {
  return barOf(save.boss.hp / save.boss.maxHp, 10, options.glyphs === 'ascii')
}

function fightLineOf(strike: Strike, options: Options, level: number, prefix = ''): string {
  return fightLineTextOf(strike, { ascii: options.glyphs === 'ascii', level, prefix })
}

function bossLineOf(save: PetSave, options: Options): string {
  const sigil = bossGlyph(save.boss.name, options.glyphs === 'ascii')
  const rank = save.boss.champion ? ' · CHAMPION' : save.boss.elite ? ' · ELITE' : ''
  const cycle = cycleOf(save.boss.depth)

  return `${sigil} Boss ${save.boss.depth}${rank} · ${bossDisplayNameOf(save.boss.depth)}${save.boss.retry ? ' · REMATCH' : ''}${cycle > 1 ? ` · Cycle ${cycle}` : ''}`
}

/** The band above the prompt: the pet, the boss, the last fight, and any choice waiting. */
export function bandView(
  kit: Kit,
  save: PetSave,
  options: Options,
  theirs: RenderElement | null,
  greeting: string | null,
  lastStrike: Strike | null,
  drop: Charm | null,
  _columns: number,
): RenderElement {
  const { Box, Text } = kit
  const power = powerOf(save)
  const hits = hitsLeftOf(save.boss.hp, power)
  const hitsText = hits === 1 ? '1 hit left · FINISH IT' : `${hits} hits left`
  const winText = `win ${winPercentOf(currentWinChanceOf(save))}%`
  const evolvePct = evolveBonusPercentOf(save.pet.evolutions)
  const change = drop === null ? null : charmChangeOf(drop, save.charm)
  const changeColor = change !== null && (change.abilityChange !== null || change.boonChange !== null)
    ? 'suggestion'
    : change === null
      ? undefined
      : VERDICT_COLORS[change.verdict]
  const cycleText = drop !== null && drop.tier > 1 ? ` · CYCLE ${drop.tier}` : ''

  return (
    <Box flexDirection="column">
      {theirs}
      {greeting === null ? null : <Text color="suggestion">{greeting}</Text>}
      {canChangeSpecies(save) ? (
        <Text color="warning" wrap="truncate-end">
          Welcome! Pick Cat, Fox or Owl and name your pet in /pets · first fight is a warm-up win.
        </Text>
      ) : null}
      {lastStrike?.moment ? (
        <Text bold color={momentToneOf(lastStrike.moment)} wrap="truncate-end">
          {momentTextOf(lastStrike.moment)}
        </Text>
      ) : null}
      {lastStrike === null ? null : (
        <Text color={lastStrike.killed ? 'success' : lastStrike.escaped ? 'warning' : undefined} wrap="truncate-end">
          {fightLineOf(lastStrike, options, save.pet.level)}
        </Text>
      )}
      <Text color={save.boss.elite || hits === 1 ? 'warning' : undefined} wrap="truncate-end">
        {`${bossLineOf(save, options)} · ${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${winText} · ${hitsText} · ${bossSpinsLeftOf(save.boss)} spins left`}
      </Text>
      {save.queuedTurns.length === 0 ? null : <Text color="warning">{queuedTurnTextOf(save.queuedTurns.length)}</Text>}
      {drop === null || change === null ? null : (
        <Box flexDirection="column">
          <Text bold color={RARITY_COLORS[drop.rarity]} wrap="truncate-end">
            {`NEW ${rarityLabel(drop.rarity).toUpperCase()} CHARM${cycleText} · ${drop.name}`}
          </Text>
          <Text color={changeColor} wrap="truncate-end">
            {`${change.label}${change.deltaText === '' ? '' : ` · ${change.deltaText}`}${change.abilityChange === null ? '' : ` · ${change.abilityChange}`}${change.boonChange === null ? '' : ` · ${change.boonChange}`} · fuse +${fuseValueOf(drop)}${save.charm === null ? '' : ` · equip fuses old +${fuseValueOf(save.charm)}`}`}
          </Text>
          <Text color="suggestion" wrap="truncate-end">
            {`${charmAbilityTextOf(drop)}${charmBoonTextOf(drop) === '' ? '' : ` · ${charmBoonTextOf(drop)} boon`} · ${styleLabelOf(drop.style)} symbol · ${charmEffectText(drop)} · ${chanceText(drop.dropChance)}`}
          </Text>
          <Text color="success" wrap="truncate-end">{spinPreviewTextOf(spinPreviewOf(save, drop))}</Text>
          <Text color="success" wrap="truncate-end">{winPreviewTextOf(winPreviewOf(save, drop))}</Text>
        </Box>
      )}
      {drop === null ? null : <Text color="warning">{drop.redrawn === true ? 'Charm ready · /pets equip or fuse' : 'Charm ready · /pets equip, fuse or redraw'}</Text>}
      {canEvolve(save) ? (
        <Text bold color="warning" wrap="truncate-end">★ Evolve ready · resets to Lv.1 · +10% damage forever · /pets evolve</Text>
      ) : null}
      <Text color={stageColorOf(save)} wrap="truncate-end">{`${petMark(save, options)} ${petTitleOf(save.pet)} · power ${power}${save.pet.evolutions > 0 ? ` · Evolve ${save.pet.evolutions} (+${evolvePct}% damage)` : ''} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP`}</Text>
    </Box>
  )
}

/** The minimized desktop pane. */
export function widgetView(kit: Kit, save: PetSave, options: Options): RenderElement {
  const { Box, Text } = kit

  return (
    <Box flexDirection="column">
      <Text bold color={stageColorOf(save)}>{`${petMark(save, options)} ${petTitleOf(save.pet)}`}</Text>
      <Text>{`${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold}`}</Text>
    </Box>
  )
}

/** The pets pane: pet, boss, charm and the one real choice. */
export function paneView(
  kit: Kit,
  save: PetSave,
  options: Options,
  actions: PetActions,
  _columns: number,
  greeting: string | null,
  drop: Charm | null,
  lastStrike: Strike | null,
): RenderElement {
  const { Box, Text, Button } = kit
  const power = powerOf(save)
  const hits = hitsLeftOf(save.boss.hp, power)
  const hitsText = hits === 1 ? '1 hit left · FINISH IT' : `${hits} hits left`
  const winText = `win ${winPercentOf(currentWinChanceOf(save))}%`
  const mood = petMoodOf(save.pet, lastStrike, save.pendingCharm !== null)
  const ascii = options.glyphs === 'ascii'
  const nextStage = nextStageAt(save.pet.level)
  const charmColor = save.charm === null ? undefined : RARITY_COLORS[save.charm.rarity]
  const ready = canEvolve(save)
  const milestone = bossMilestoneOf(save.boss.depth, save.boss.champion)
  const evolvePct = evolveBonusPercentOf(save.pet.evolutions)
  const fresh = canChangeSpecies(save)
  const streak = streakTextOf(save.record)

  return (
    <Box flexDirection="column">
      <Text bold>{`Side Quest${options.keeperName === 'You' ? '' : ` for ${options.keeperName}`}`}</Text>
      {greeting === null ? null : <Text color="suggestion">{greeting}</Text>}
      {fresh ? (
        <Box flexDirection="column" marginBottom={1}>
          <Text bold color="warning">Welcome! Choose your companion.</Text>
          <Box flexDirection="row">
            <Button plain hotkey="c" onPress={() => actions.pet('cat')}>{' Cat '}</Button>
            <Button plain hotkey="f" onPress={() => actions.pet('fox')}>{' Fox '}</Button>
            <Button plain hotkey="o" onPress={() => actions.pet('owl')}>{' Owl '}</Button>
            <Text color="suggestion">{`  selected: ${PET_LOOK[save.pet.species].label}`}</Text>
          </Box>
          <Text dimColor>Name it: /pets name Mochi</Text>
          <Text color="suggestion">Do one work turn to start. Your first fight is a warm-up win with a rare or better charm.</Text>
        </Box>
      ) : null}
      <Text bold color={stageColorOf(save)}>{`${petMark(save, options)} ${petTitleOf(save.pet)} · Lv.${save.pet.level}`}</Text>
      <Text>{`Power ${power} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP${save.pet.evolutions > 0 ? ` · +${evolvePct}% damage` : ''}`}</Text>
      <Text dimColor>{growthLineOf(save)}</Text>
      {mood === null ? null : <Text color="suggestion">{mood}</Text>}
      {ready ? (
        <Box flexDirection="row">
          <Button plain hotkey="v" onPress={actions.evolve}>{' Evolve '}</Button>
          <Text color="warning">{'  ★ Back to Lv.1 Baby · +10% damage forever · keeps boss & charm'}</Text>
        </Box>
      ) : null}
      {!ready && nextStage === null && save.pendingCharm !== null ? (
        <Text dimColor>Equip or fuse the waiting charm first, then Evolve.</Text>
      ) : null}
      <Box marginTop={1} flexDirection="column">
        <Text bold color={save.boss.champion ? 'warning' : save.boss.elite ? 'warning' : undefined}>{bossLineOf(save, options)}</Text>
        <Text dimColor>{bossIntroOf(save.boss.depth)}</Text>
        <Text color={save.boss.champion ? 'warning' : 'suggestion'}>{bossTraitLineOf(save.boss.depth, save.boss.retry)}</Text>
        <Text color={hits === 1 ? 'warning' : undefined}>{`${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${winText} · ${hitsText} · ${bossSpinsLeftOf(save.boss)} spins left`}</Text>
        {streak === null ? null : <Text bold color="warning">{streak}</Text>}
        {milestone === null ? null : (
          <Text color={save.boss.champion ? 'warning' : 'suggestion'}>{milestone}</Text>
        )}
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text bold color={charmColor}>Equipped</Text>
        <Text color={charmColor}>{charmSummaryText(save.charm, ascii)}</Text>
      </Box>

      {lastStrike?.moment ? (
        <Text bold color={momentToneOf(lastStrike.moment)}>
          {momentTextOf(lastStrike.moment)}
        </Text>
      ) : null}
      {lastStrike === null ? null : (
        <Text color={lastStrike.killed ? 'success' : lastStrike.escaped ? 'warning' : undefined}>
          {fightLineOf(lastStrike, options, save.pet.level, 'Last: ')}
        </Text>
      )}
      {lastStrike === null || lastStrike.rounds.length === 0 ? null : (
        <Box marginTop={1} flexDirection="column">
          <Text bold color={lastStrike.escaped ? 'warning' : 'success'}>{`Last slot · ${lastStrike.rounds.length} spin${lastStrike.rounds.length === 1 ? '' : 's'}`}</Text>
          {spinHistoryOf(lastStrike, ascii).map(line => (
            <Text color={line.triple ? 'warning' : line.hit ? undefined : 'inactive'}>
              {spinHistoryLineTextOf(line)}
            </Text>
          ))}
        </Box>
      )}

      {dropBox(kit, options, save, drop, actions.equip, actions.fuse, actions.redraw)}
      {save.queuedTurns.length === 0 ? null : <Text color="warning">{queuedTurnTextOf(save.queuedTurns.length)}</Text>}

      {drop === null && !ready ? (
        <Box marginTop={1} flexDirection="column">
          <Text dimColor>Work: edits 1 · failed tests 1 · passing tests 2 · commits/deletes 3 (cap 6).</Text>
          <Text dimColor>{`One slot · fuse for permanent power · Evolve at Lv.15 (+10% forever) · naps +1 XP/hour`}</Text>
        </Box>
      ) : null}
    </Box>
  )
}

function dropBox(
  kit: Kit,
  options: Options,
  save: PetSave,
  drop: Charm | null,
  equip: () => void,
  fuse: () => void,
  redraw: () => void,
): RenderElement | null {
  const { Box, Text, Button } = kit

  if (drop === null) return null

  const ascii = options.glyphs === 'ascii'
  const tone = RARITY_COLORS[drop.rarity]
  const change = charmChangeOf(drop, save.charm)
  const cycleText = drop.tier > 1 ? ` · CYCLE ${drop.tier}` : ''
  const statLine = `${change.label}${change.deltaText === '' ? '' : ` · ${change.deltaText}`}`
  const ruleLine = [change.abilityChange, change.boonChange]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · ')
  const canRedraw = drop.redrawn !== true

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color={tone}>{`NEW ${rarityLabel(drop.rarity).toUpperCase()} CHARM${cycleText} · ${drop.name}`}</Text>
      <Text bold color={VERDICT_COLORS[change.verdict]}>{statLine}</Text>
      {ruleLine === '' ? null : <Text color="suggestion">{ruleLine}</Text>}
      <Text color="suggestion">{`Fuse for +${fuseValueOf(drop)} permanent power`}</Text>
      {save.charm === null ? null : (
        <Text color="suggestion">{`Equip also fuses your old charm for +${fuseValueOf(save.charm)} power`}</Text>
      )}
      <Text color="success">{spinPreviewTextOf(spinPreviewOf(save, drop))}</Text>
      <Text color="success">{winPreviewTextOf(winPreviewOf(save, drop))}</Text>
      <Box flexDirection="row">
        <Button plain hotkey="e" onPress={equip}>{' Equip '}</Button>
        <Button plain hotkey="f" onPress={fuse}>{` Fuse +${fuseValueOf(drop)} `}</Button>
        {canRedraw
          ? <Button plain hotkey="r" onPress={redraw}>{' Redraw '}</Button>
          : <Text dimColor>{' Redraw used '}</Text>}
      </Box>
      <Text dimColor>{canRedraw ? 'Redraw swaps it for a new charm of the same rarity, once.' : 'This charm was already redrawn.'}</Text>
      <Text color={tone}>{charmDetailText(drop, ascii)}</Text>
    </Box>
  )
}
