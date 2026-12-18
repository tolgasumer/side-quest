/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import { abilityOf } from './abilities'
import { powerOf } from './engine'
import { BOSS_LIMIT, bossGlyph } from './boss'
import {
  chanceText,
  charmEffectText,
  charmVerdictOf,
  charmVerdictText,
  styleLabelOf,
  type CharmVerdict,
} from './loot'
import { momentTextOf, momentToneOf } from './moments'
import { PET_STAGE_ASCII, nextStageAt, petGlyph, petTitleOf, stageOf, type PetStage } from './pet'
import { hitTextOf, reelFrame } from './reels'
import { barOf } from './text'
import { charmTrophyText } from './trophy'
import type { Options } from './settings'
import type { Charm, PetSave, Strike } from './types'

export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type PetActions = {
  equip: () => void
  discard: () => void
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

function markOf(options: Options): string {
  return options.glyphs === 'ascii' ? '*' : '✦'
}

function petMark(save: PetSave, options: Options): string {
  if (options.glyphs === 'ascii') {
    const initial = save.pet.species.slice(0, 1).toUpperCase()

    return `${initial}${PET_STAGE_ASCII[stageOf(save.pet.level)]}`
  }

  return petGlyph(save.pet.species, save.pet.level)
}

function xpBarOf(save: PetSave, options: Options): string {
  return barOf(save.pet.xp / save.pet.threshold, 10, options.glyphs === 'ascii')
}

function bossBarOf(save: PetSave, options: Options): string {
  return barOf(save.boss.hp / save.boss.maxHp, 10, options.glyphs === 'ascii')
}

function reelStripOf(strike: Strike, options: Options): string {
  const frame = reelFrame(strike.style, strike.reels, options.glyphs === 'ascii')

  return options.glyphs === 'ascii' ? frame : `🎰${frame}`
}

function bossLineOf(save: PetSave, options: Options): string {
  const sigil = bossGlyph(save.boss.name, options.glyphs === 'ascii')

  return `${sigil} Boss ${save.boss.depth}${save.boss.elite ? ' · ELITE' : ''} · ${save.boss.name}${save.boss.retry ? ' · REMATCH' : ''}`
}

function hitStatusOf(strike: Strike, save: PetSave): string {
  if (strike.killed) return 'BOSS DOWN'
  if (strike.escaped) return 'BOSS ESCAPED'

  return `${strike.bossName} ${save.boss.hp}/${save.boss.maxHp}`
}

/** The band above the prompt: the pet, the boss, the last hit, and any choice waiting. */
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
  const mark = markOf(options)

  return (
    <Box flexDirection="column">
      {theirs}
      {greeting === null ? null : <Text color="suggestion">{greeting}</Text>}
      {lastStrike?.moment ? (
        <Text bold color={momentToneOf(lastStrike.moment)} wrap="truncate-end">
          {momentTextOf(lastStrike.moment)}
        </Text>
      ) : null}
      {lastStrike === null ? null : (
        <Text color={lastStrike.killed ? 'success' : lastStrike.escaped ? 'warning' : undefined} wrap="truncate-end">
          {`${hitTextOf(lastStrike.reels, lastStrike.damage)} · ${reelStripOf(lastStrike, options)}${lastStrike.note === null ? '' : ` · ${lastStrike.note}`} · ${hitStatusOf(lastStrike, save)} · +${lastStrike.xp} XP${lastStrike.leveled ? ` · LEVEL ${save.pet.level}` : ''}`}
        </Text>
      )}
      <Text color={save.boss.elite ? 'warning' : undefined} wrap="truncate-end">
        {`${bossLineOf(save, options)} · ${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${Math.max(0, BOSS_LIMIT - save.boss.hits)} rolls left`}
      </Text>
      {drop === null ? null : (
        <Text color={RARITY_COLORS[drop.rarity]} wrap="truncate-end">
          {`${mark} ${charmVerdictText(drop, save.charm)} · ${drop.name} · ${abilityOf(drop.ability).name} · ${styleLabelOf(drop.style)} symbol · ${charmEffectText(drop)} · ${chanceText(drop.dropChance)}`}
        </Text>
      )}
      {drop === null ? null : <Text color="warning">Charm ready · /pets equip or discard</Text>}
      <Text color={stageColorOf(save)} wrap="truncate-end">{`${petMark(save, options)} ${petTitleOf(save.pet)} · power ${power} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP`}</Text>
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
  columns: number,
  greeting: string | null,
  drop: Charm | null,
  lastStrike: Strike | null,
): RenderElement {
  const { Box, Text } = kit
  const power = powerOf(save)
  const ascii = options.glyphs === 'ascii'
  const nextStage = nextStageAt(save.pet.level)
  const charmColor = save.charm === null ? undefined : RARITY_COLORS[save.charm.rarity]

  return (
    <Box flexDirection="column">
      <Text bold>{`Vibe Pets${options.keeperName === 'You' ? '' : ` for ${options.keeperName}`}`}</Text>
      {greeting === null ? null : <Text color="suggestion">{greeting}</Text>}
      <Text bold color={stageColorOf(save)}>{`${petMark(save, options)} ${petTitleOf(save.pet)} · Lv.${save.pet.level}`}</Text>
      <Text>{`Power ${power} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP`}</Text>
      <Text dimColor>{nextStage === null ? 'Final form' : `Next evolution at Lv.${nextStage}`}</Text>
      <Box marginTop={1} flexDirection="column">
        <Text bold color={save.boss.elite ? 'warning' : undefined}>{bossLineOf(save, options)}</Text>
        <Text>{`${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${Math.max(0, BOSS_LIMIT - save.boss.hits)} rolls left`}</Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text bold color={charmColor}>Equipped</Text>
        <Text color={charmColor}>{charmTrophyText(save.charm, columns, ascii)}</Text>
      </Box>

      {lastStrike?.moment ? (
        <Text bold color={momentToneOf(lastStrike.moment)}>
          {momentTextOf(lastStrike.moment)}
        </Text>
      ) : null}
      {lastStrike === null ? null : (
        <Text color={lastStrike.killed ? 'success' : lastStrike.escaped ? 'warning' : undefined}>
          {`Last: ${hitTextOf(lastStrike.reels, lastStrike.damage)} · ${reelStripOf(lastStrike, options)}${lastStrike.note === null ? '' : ` · ${lastStrike.note}`} · ${hitStatusOf(lastStrike, save)} · +${lastStrike.xp} XP${lastStrike.leveled ? ` · LEVEL ${save.pet.level}` : ''}`}
        </Text>
      )}

      {dropBox(kit, options, drop, actions.equip, actions.discard, columns, save.charm)}

      <Box marginTop={1} flexDirection="column">
        <Text dimColor>Work earns XP: edits 1 · failed tests 1 · passing tests 2 · commits and big deletes 3.</Text>
        <Text dimColor>Each hit deals your full power; three hits triple it and a miss deals nothing. One charm slot; the hit symbol is cosmetic.</Text>
      </Box>
    </Box>
  )
}

function dropBox(
  kit: Kit,
  options: Options,
  drop: Charm | null,
  equip: () => void,
  discard: () => void,
  columns: number,
  equipped: Charm | null,
): RenderElement | null {
  const { Box, Text, Button } = kit

  if (drop === null) return null

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color={RARITY_COLORS[drop.rarity]}>New charm · equip or discard</Text>
      <Text bold color={VERDICT_COLORS[charmVerdictOf(drop, equipped)]}>{charmVerdictText(drop, equipped)}</Text>
      <Text color={RARITY_COLORS[drop.rarity]}>{charmTrophyText(drop, columns, options.glyphs === 'ascii')}</Text>
      <Box flexDirection="row">
        <Button plain hotkey="e" onPress={equip}>{' Equip '}</Button>
        <Button plain hotkey="d" onPress={discard}>{' Discard '}</Button>
      </Box>
    </Box>
  )
}
