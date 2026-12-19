/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import { charmAbilityTextOf, charmBoonTextOf } from './abilities'
import { canEvolve, powerOf } from './engine'
import { BOSS_LIMIT, bossGlyph, bossMilestoneOf, cycleOf, hitsLeftOf } from './boss'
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
import { PET_STAGE_ASCII, evolveBonusPercentOf, evolutionMarkOf, nextStageAt, petGlyph, petTitleOf, stageOf, type PetStage } from './pet'
import { hitTextOf, reelFrame } from './reels'
import { barOf } from './text'
import { charmDetailText, charmSummaryText } from './trophy'
import type { Options } from './settings'
import type { Charm, PetSave, Strike } from './types'

export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type PetActions = {
  equip: () => void
  fuse: () => void
  discard: () => void
  evolve: () => void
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
  if (save.pet.keepsakes > 0) powerParts.push(`+${save.pet.keepsakes} keepsakes`)

  return `Evolve ${save.pet.evolutions} · ${growth}${powerParts.length === 0 ? '' : ` · ${powerParts.join(' · ')} power`}`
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
  const rank = save.boss.champion ? ' · CHAMPION' : save.boss.elite ? ' · ELITE' : ''
  const cycle = cycleOf(save.boss.depth)

  return `${sigil} Boss ${save.boss.depth}${rank} · ${save.boss.name}${save.boss.retry ? ' · REMATCH' : ''}${cycle > 1 ? ` · Cycle ${cycle}` : ''}`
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
  const hits = hitsLeftOf(save.boss.hp, power)
  const hitsText = hits === 1 ? '1 hit left · FINISH IT' : `${hits} hits left`
  const evolvePct = evolveBonusPercentOf(save.pet.evolutions)
  const change = drop === null ? null : charmChangeOf(drop, save.charm)
  const tierText = drop !== null && drop.tier > 1 ? ` TIER ${drop.tier}` : ''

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
          {`${hitTextOf(lastStrike.reels, lastStrike.damage)} · ${reelStripOf(lastStrike, options)}${lastStrike.note === null ? '' : ` · ${lastStrike.note}`}${lastStrike.killed || lastStrike.escaped ? '' : ` · ${hitStatusOf(lastStrike, save)}`} · +${lastStrike.xp} XP${lastStrike.leveled ? ` · LEVEL UP · Lv.${save.pet.level}` : ''}`}
        </Text>
      )}
      <Text color={save.boss.elite || hits === 1 ? 'warning' : undefined} wrap="truncate-end">
        {`${bossLineOf(save, options)} · ${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${hitsText} · ${Math.max(0, BOSS_LIMIT - save.boss.hits)} rolls left`}
      </Text>
      {save.queuedTurn === null ? null : <Text color="warning">1 work turn waiting · resolve the charm to play it</Text>}
      {drop === null || change === null ? null : (
        <Box flexDirection="column">
          <Text bold color={RARITY_COLORS[drop.rarity]} wrap="truncate-end">
            {`NEW ${rarityLabel(drop.rarity).toUpperCase()}${tierText} CHARM · ${drop.name}`}
          </Text>
          <Text color={VERDICT_COLORS[change.verdict]} wrap="truncate-end">
            {`${change.label}${change.deltaText === '' ? '' : ` · ${change.deltaText}`}${change.abilityChange === null ? '' : ` · ${change.abilityChange}`}${change.boonChange === null ? '' : ` · ${change.boonChange}`} · fuse +${fuseValueOf(drop)}`}
          </Text>
          <Text color="suggestion" wrap="truncate-end">
            {`${charmAbilityTextOf(drop)}${charmBoonTextOf(drop) === '' ? '' : ` · ${charmBoonTextOf(drop)} boon`} · ${styleLabelOf(drop.style)} symbol · ${charmEffectText(drop)} · ${chanceText(drop.dropChance)}`}
          </Text>
        </Box>
      )}
      {drop === null ? null : <Text color="warning">Charm ready · /pets equip, fuse or discard</Text>}
      {canEvolve(save) ? (
        <Text bold color="warning" wrap="truncate-end">★ Evolve ready · +10% damage forever · /pets evolve</Text>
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
  const mood = petMoodOf(save.pet, lastStrike, save.pendingCharm !== null)
  const ascii = options.glyphs === 'ascii'
  const nextStage = nextStageAt(save.pet.level)
  const charmColor = save.charm === null ? undefined : RARITY_COLORS[save.charm.rarity]
  const ready = canEvolve(save)
  const milestone = bossMilestoneOf(save.boss.depth, save.boss.champion)
  const evolvePct = evolveBonusPercentOf(save.pet.evolutions)

  return (
    <Box flexDirection="column">
      <Text bold>{`Vibe Pets${options.keeperName === 'You' ? '' : ` for ${options.keeperName}`}`}</Text>
      {greeting === null ? null : <Text color="suggestion">{greeting}</Text>}
      <Text bold color={stageColorOf(save)}>{`${petMark(save, options)} ${petTitleOf(save.pet)} · Lv.${save.pet.level}`}</Text>
      <Text>{`Power ${power} · ${xpBarOf(save, options)} ${save.pet.xp}/${save.pet.threshold} XP${save.pet.evolutions > 0 ? ` · +${evolvePct}% damage` : ''}`}</Text>
      <Text dimColor>{growthLineOf(save)}</Text>
      {mood === null ? null : <Text color="suggestion">{mood}</Text>}
      {ready ? (
        <Box flexDirection="row">
          <Button plain hotkey="v" onPress={actions.evolve}>{' Evolve '}</Button>
          <Text color="warning">{'  ★ +10% damage forever · keeps boss and charm'}</Text>
        </Box>
      ) : null}
      {!ready && nextStage === null && save.pendingCharm !== null ? (
        <Text dimColor>Resolve the waiting charm, then Evolve.</Text>
      ) : null}
      <Box marginTop={1} flexDirection="column">
        <Text bold color={save.boss.champion ? 'warning' : save.boss.elite ? 'warning' : undefined}>{bossLineOf(save, options)}</Text>
        <Text color={hits === 1 ? 'warning' : undefined}>{`${bossBarOf(save, options)} ${save.boss.hp}/${save.boss.maxHp} · ${hitsText} · ${Math.max(0, BOSS_LIMIT - save.boss.hits)} rolls left`}</Text>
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
          {`Last: ${hitTextOf(lastStrike.reels, lastStrike.damage)} · ${reelStripOf(lastStrike, options)}${lastStrike.note === null ? '' : ` · ${lastStrike.note}`}${lastStrike.killed || lastStrike.escaped ? '' : ` · ${hitStatusOf(lastStrike, save)}`} · +${lastStrike.xp} XP${lastStrike.leveled ? ` · LEVEL UP · Lv.${save.pet.level}` : ''}`}
        </Text>
      )}

      {dropBox(kit, options, drop, actions.equip, actions.fuse, actions.discard, save.charm)}
      {save.queuedTurn === null ? null : <Text color="warning">1 work turn waiting · resolve the charm to play it</Text>}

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
  drop: Charm | null,
  equip: () => void,
  fuse: () => void,
  discard: () => void,
  equipped: Charm | null,
): RenderElement | null {
  const { Box, Text, Button } = kit

  if (drop === null) return null

  const ascii = options.glyphs === 'ascii'
  const tone = RARITY_COLORS[drop.rarity]
  const change = charmChangeOf(drop, equipped)
  const tierText = drop.tier > 1 ? ` · TIER ${drop.tier}` : ''
  const changeLine = [change.deltaText, change.abilityChange, change.boonChange]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · ')

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color={tone}>{`NEW ${rarityLabel(drop.rarity).toUpperCase()}${tierText} CHARM · ${drop.name}`}</Text>
      <Text bold color={VERDICT_COLORS[change.verdict]}>{`${change.label}${changeLine === '' ? '' : ` · ${changeLine}`}`}</Text>
      <Text color="suggestion">{`Fuse for +${fuseValueOf(drop)} permanent power`}</Text>
      <Box flexDirection="row">
        <Button plain hotkey="e" onPress={equip}>{' Equip '}</Button>
        <Button plain hotkey="f" onPress={fuse}>{` Fuse +${fuseValueOf(drop)} `}</Button>
        <Button plain hotkey="d" onPress={discard}>{' Discard '}</Button>
      </Box>
      <Text color={tone}>{charmDetailText(drop, ascii)}</Text>
    </Box>
  )
}
