/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import { CLASS_MOVES, CLASS_ORDER, CLASS_REEL_RULES, CLASS_STATS } from './classes'
import { heroPowerOf } from './engine'
import { chanceText, charmEffectText, oneInText } from './loot'
import { reelText } from './reels'
import { isLevelReady } from './save'
import type { Options } from './settings'
import { barOf } from './text'
import type { Battle, Charm, ClassName, GuildSave } from './types'

export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type GuildActions = {
  choose: (className: ClassName) => void
  equip: () => void
  discard: () => void
}

const CLASS_COLORS: Record<ClassName, string> = {
  Warrior: 'warning',
  Rogue: 'success',
  Mage: 'suggestion',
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

function reelStripOf(battle: Battle, options: Options): string {
  const strip = reelText(battle.heroClass, battle.reels, options.glyphs === 'ascii')

  return options.glyphs === 'ascii' ? `[${strip}]` : `🎰${strip}`
}

function xpBarOf(hero: GuildSave['hero'], options: Options): string {
  return barOf(hero.xp / hero.threshold, 10, options.glyphs === 'ascii')
}

function charmLine(charm: Charm | null): string {
  if (charm === null) return 'No charm equipped'

  return `${charm.name} · ${charm.className} · ${charmEffectText(charm)}`
}

/** The band above the prompt: the hero, the last battle, and any choice waiting. */
export function bandView(
  kit: Kit,
  save: GuildSave,
  options: Options,
  theirs: RenderElement | null,
  lastBattle: Battle | null,
  drop: Charm | null,
  _columns: number,
): RenderElement {
  const { Box, Text } = kit
  const hero = save.hero
  const ready = isLevelReady(save)
  const power = heroPowerOf(save)
  const mark = markOf(options)

  return (
    <Box flexDirection="column">
      {theirs}
      {lastBattle === null ? null : (
        <Text color={lastBattle.won ? 'success' : 'error'} wrap="truncate-end">
          {`${lastBattle.won ? 'WIN' : 'LOSS'} · ${reelStripOf(lastBattle, options)}${lastBattle.note === null ? '' : ` ${lastBattle.note}`} · ${lastBattle.line} · +${lastBattle.xp} XP`}
        </Text>
      )}
      {drop === null ? null : (
        <Text color={RARITY_COLORS[drop.rarity]} wrap="truncate-end">
          {`${mark} ${drop.name} · ${RARITY_LABELS[drop.rarity]} ${chanceText(drop.dropChance)} · ${drop.className} · ${charmEffectText(drop)}`}
        </Text>
      )}
      {ready || drop !== null ? (
        <Text color="warning">
          {ready && drop !== null
            ? 'Level and charm ready · /guild'
            : ready
              ? 'Level ready · /guild choose'
              : 'Charm ready · /guild equip or discard'}
        </Text>
      ) : null}
      <Text wrap="truncate-end">{`${hero.className} Lv.${hero.level} · power ${power} · ${xpBarOf(hero, options)} ${hero.xp}/${hero.threshold} XP`}</Text>
    </Box>
  )
}

/** The minimized desktop pane. */
export function widgetView(kit: Kit, save: GuildSave, options: Options): RenderElement {
  const { Box, Text } = kit
  const hero = save.hero

  return (
    <Box flexDirection="column">
      <Text bold color={CLASS_COLORS[hero.className]}>{`${hero.className} Lv.${hero.level}`}</Text>
      <Text>{`${xpBarOf(hero, options)} ${hero.xp}/${hero.threshold}`}</Text>
    </Box>
  )
}

/** The guild pane: the hero, the charm, and the two real choices. */
export function paneView(
  kit: Kit,
  save: GuildSave,
  options: Options,
  actions: GuildActions,
  columns: number,
  drop: Charm | null,
  lastBattle: Battle | null,
): RenderElement {
  const { Box, Text, Button } = kit
  const hero = save.hero
  const power = heroPowerOf(save)
  const ready = isLevelReady(save)
  const wide = columns >= 48
  const mark = markOf(options)

  return (
    <Box flexDirection="column">
      <Text bold>{`Vibe Guild${options.keeperName === 'You' ? '' : ` for ${options.keeperName}`}`}</Text>
      <Text bold color={CLASS_COLORS[hero.className]}>{`${hero.className} · Lv.${hero.level}`}</Text>
      <Text>{`Power ${power} · ${xpBarOf(hero, options)} ${hero.xp}/${hero.threshold} XP`}</Text>
      <Text dimColor>{`Record ${hero.wins}W / ${hero.losses}L · ${CLASS_STATS[hero.className]} · ${CLASS_MOVES[hero.className]}`}</Text>
      <Text dimColor>{CLASS_REEL_RULES[hero.className]}</Text>
      <Box marginTop={1} flexDirection="column">
        <Text color={hero.charm === null ? undefined : RARITY_COLORS[hero.charm.rarity]}>
          {`${mark} ${charmLine(hero.charm)}`}
        </Text>
        {hero.charm !== null && hero.charm.dropChance > 0 ? (
          <Text dimColor>{`${RARITY_LABELS[hero.charm.rarity]} · rarity ${chanceText(hero.charm.dropChance)} · ${oneInText(hero.charm.dropChance)} drops`}</Text>
        ) : null}
        {hero.charm !== null && hero.charm.className !== hero.className ? (
          <Text dimColor>{`Switch to ${hero.charm.className} to use it.`}</Text>
        ) : null}
      </Box>

      {lastBattle === null ? null : (
        <Text color={lastBattle.won ? 'success' : 'error'}>
          {`Last: ${lastBattle.won ? 'WIN' : 'LOSS'} · ${reelStripOf(lastBattle, options)}${lastBattle.note === null ? '' : ` ${lastBattle.note}`} · ${lastBattle.line} · +${lastBattle.xp} XP`}
        </Text>
      )}

      {dropBox(kit, options, drop, actions.equip, actions.discard)}

      {ready ? (
        <Box flexDirection="column" marginTop={1}>
          <Text bold color="warning">Level up</Text>
          <Text dimColor>Choose a class. The work lean adds +1 power if you match it.</Text>
          <Box flexDirection={wide ? 'row' : 'column'}>
            {CLASS_ORDER.map((className, index) => (
              <Button key={className} plain hotkey={String(index + 1)} onPress={() => actions.choose(className)}>
                {` ${className} `}
              </Button>
            ))}
          </Box>
        </Box>
      ) : null}

      <Box marginTop={1} flexDirection="column">
        <Text dimColor>Commits train Warrior. Tests train Rogue. Edits train Mage.</Text>
        <Text dimColor>Elite every 5 levels. Rogue wins exact ties.</Text>
        <Text dimColor>Omen reels add +1 power per hit. Each class resolves them differently.</Text>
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
      <Text bold color={RARITY_COLORS[drop.rarity]}>{`New charm · ${RARITY_LABELS[drop.rarity]}`}</Text>
      <Text>{`${markOf(options)} ${drop.name}`}</Text>
      <Text dimColor>{`${drop.className} · ${charmEffectText(drop)}`}</Text>
      <Text dimColor>{`Rarity ${chanceText(drop.dropChance)} · ${oneInText(drop.dropChance)} drops`}</Text>
      <Box flexDirection="row">
        <Button plain hotkey="e" onPress={equip}>{' Equip '}</Button>
        <Button plain hotkey="d" onPress={discard}>{' Discard '}</Button>
      </Box>
    </Box>
  )
}
