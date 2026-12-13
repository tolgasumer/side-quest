/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import { powerOf } from './engine'
import { BOSS_LIMIT } from './boss'
import { chanceText, charmEffectText, oneInText } from './loot'
import { petGlyph, petTitleOf } from './pet'
import { reelText } from './reels'
import { barOf } from './text'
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

const RARITY_LABELS: Record<Charm['rarity'], string> = {
  common: 'common',
  rare: 'rare',
  epic: 'epic',
  mythic: 'mythic',
}

function markOf(options: Options): string {
  return options.glyphs === 'ascii' ? '*' : '✦'
}

function petMark(save: PetSave, options: Options): string {
  return options.glyphs === 'ascii' ? save.pet.species.slice(0, 1).toUpperCase() : petGlyph(save.pet.species, save.pet.level)
}

function xpBarOf(save: PetSave, options: Options): string {
  return barOf(save.pet.xp / save.pet.threshold, 10, options.glyphs === 'ascii')
}

function bossBarOf(save: PetSave, options: Options): string {
  return barOf(save.boss.hp / save.boss.maxHp, 10, options.glyphs === 'ascii')
}

function reelStripOf(strike: Strike, options: Options): string {
  const strip = reelText(strike.style, strike.reels, options.glyphs === 'ascii')

  return options.glyphs === 'ascii' ? `[${strip}]` : `🎰${strip}`
}

function charmLine(charm: Charm | null): string {
  if (charm === null) return 'No charm equipped'

  return `${charm.name} · ${charm.style} · ${charmEffectText(charm)}`
}

/** The band above the prompt: the pet, the boss, the last hit, and any choice waiting. */
export function bandView(
  kit: Kit,
  save: PetSave,
  options: Options,
  theirs: RenderElement | null,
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
      {lastStrike === null ? null : (
        <Text color={lastStrike.killed ? 'success' : undefined} wrap="truncate-end">
          {`HIT ${lastStrike.damage} · ${reelStripOf(lastStrike, options)}${lastStrike.note === null ? '' : ` ${lastStrike.note}`} · ${lastStrike.killed ? 'BOSS DOWN' : lastStrike.escaped ? 'BOSS ESCAPED' : `${lastStrike.bossName} ${save.boss.hp}/${save.boss.maxHp}`} · +${lastStrike.xp} XP${lastStrike.leveled ? ` · LEVEL ${save.pet.level}` : ''}${lastStrike.evolved ? ' · EVOLVED' : ''}`}
        </Text>
      )}
      <Text color={save.boss.elite ? 'warning' : undefined} wrap="truncate-end">
        {`Boss ${save.boss.depth}${save.boss.elite ? ' ELITE' : ''} · ${save.boss.name} · ${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${Math.max(0, BOSS_LIMIT - save.boss.hits)} hits left`}
      </Text>
      {drop === null ? null : (
        <Text color={RARITY_COLORS[drop.rarity]} wrap="truncate-end">
          {`${mark} ${drop.name} · ${RARITY_LABELS[drop.rarity]} ${chanceText(drop.dropChance)} · ${drop.style} · ${charmEffectText(drop)}`}
        </Text>
      )}
      {drop === null ? null : <Text color="warning">Charm ready · /pets equip or discard</Text>}
      <Text wrap="truncate-end">{`${petMark(save, options)} ${petTitleOf(save.pet)} · power ${power} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP`}</Text>
    </Box>
  )
}

/** The minimized desktop pane. */
export function widgetView(kit: Kit, save: PetSave, options: Options): RenderElement {
  const { Box, Text } = kit

  return (
    <Box flexDirection="column">
      <Text bold>{`${petMark(save, options)} ${petTitleOf(save.pet)}`}</Text>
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
  drop: Charm | null,
  lastStrike: Strike | null,
): RenderElement {
  const { Box, Text } = kit
  const power = powerOf(save)
  const mark = markOf(options)

  return (
    <Box flexDirection="column">
      <Text bold>{`Vibe Pets${options.keeperName === 'You' ? '' : ` for ${options.keeperName}`}`}</Text>
      <Text bold>{`${petMark(save, options)} ${petTitleOf(save.pet)} · Lv.${save.pet.level}`}</Text>
      <Text>{`Power ${power} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP`}</Text>
      <Box marginTop={1} flexDirection="column">
        <Text bold color={save.boss.elite ? 'warning' : undefined}>
          {`Boss ${save.boss.depth}${save.boss.elite ? ' · ELITE' : ''} · ${save.boss.name}`}
        </Text>
        <Text>{`${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${Math.max(0, BOSS_LIMIT - save.boss.hits)} hits left`}</Text>
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Text color={save.charm === null ? undefined : RARITY_COLORS[save.charm.rarity]}>
          {`${mark} ${charmLine(save.charm)}`}
        </Text>
        {save.charm !== null && save.charm.dropChance > 0 ? (
          <Text dimColor>{`${RARITY_LABELS[save.charm.rarity]} · rarity ${chanceText(save.charm.dropChance)} · ${oneInText(save.charm.dropChance)} drops`}</Text>
        ) : null}
      </Box>

      {lastStrike === null ? null : (
        <Text color={lastStrike.killed ? 'success' : undefined}>
          {`Last: HIT ${lastStrike.damage} · ${reelStripOf(lastStrike, options)}${lastStrike.note === null ? '' : ` ${lastStrike.note}`} · ${lastStrike.killed ? 'BOSS DOWN' : lastStrike.escaped ? 'BOSS ESCAPED' : `${lastStrike.bossName} ${save.boss.hp}/${save.boss.maxHp}`} · +${lastStrike.xp} XP${lastStrike.leveled ? ` · LEVEL ${save.pet.level}` : ''}${lastStrike.evolved ? ' · EVOLVED' : ''}`}
        </Text>
      )}

      {dropBox(kit, options, drop, actions.equip, actions.discard)}

      <Box marginTop={1} flexDirection="column">
        <Text dimColor>Work earns XP: edits 1 · failed tests 1 · passing tests 2 · commits and big deletes 3.</Text>
        <Text dimColor>One charm slot. Styles: heavy doubles a triple, precise rerolls a blank, wild starts with a hit.</Text>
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
): RenderElement | null {
  const { Box, Text, Button } = kit

  if (drop === null) return null

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color={RARITY_COLORS[drop.rarity]}>{`New charm · ${RARITY_LABELS[drop.rarity]} · ${drop.style}`}</Text>
      <Text>{`${markOf(options)} ${drop.name}`}</Text>
      <Text dimColor>{charmEffectText(drop)}</Text>
      <Text dimColor>{`Rarity ${chanceText(drop.dropChance)} · ${oneInText(drop.dropChance)} drops`}</Text>
      <Box flexDirection="row">
        <Button plain hotkey="e" onPress={equip}>{' Equip '}</Button>
        <Button plain hotkey="d" onPress={discard}>{' Discard '}</Button>
      </Box>
    </Box>
  )
}
