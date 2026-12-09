/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import { SLOT_LABELS, TIER_COLORS, TIER_LABELS, classOf, itemOf, spriteOf } from './catalog'
import { LOG_LIMIT } from './constants'
import { maxHpOf, perkText, xpToNext } from './engine'
import type { Options } from './settings'
import { agoOf, barOf, clip, commaOf, fit, glyphOf } from './text'
import type { Item, Save, Slot, Tab, Tier } from './types'

/** The elements this mod draws with everywhere. `Progress` stays out so the bar reads the same on every surface. */
export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type PaneActions = {
  tab: (next: Tab) => void
  equip: (slot: Slot, itemId: string) => void
  unequip: (slot: Slot) => void
}

const SLOT_ORDER: readonly Slot[] = ['hand', 'armor', 'trinket', 'pet']
const TIER_RANK: Record<Tier, number> = { legendary: 3, epic: 2, rare: 1, common: 0 }

/** The equipped gear, in slot order, as one short list of glyphs. */
function gearGlyphs(save: Save, glyphs: Options['glyphs']): string {
  const parts: string[] = []

  for (const slot of SLOT_ORDER) {
    const item = itemOf(save.equipped[slot])

    if (item === null) continue

    parts.push(glyphOf(item, glyphs))
  }

  return parts.join('')
}

/**
 * One status line, cut to `columns`. The pieces that matter most come first,
 * so what a narrow terminal loses is the tail.
 */
export function bandLine(save: Save, options: Options, columns: number): string {
  const level = save.hero.level
  const need = xpToNext(level)
  const maxHp = maxHpOf(save)
  const isAscii = options.glyphs === 'ascii'
  const pieces: string[] = [
    `${isAscii ? '*' : '⚔'} Lv.${level} ${classOf(save)}`,
    `${barOf(need === 0 ? 1 : save.hero.xp / need, 8, options.glyphs)} ${need === 0 ? 'MAX' : `${save.hero.xp}/${need}`}`,
    `${isAscii ? 'HP' : '♥'} ${barOf(maxHp === 0 ? 0 : save.hero.hp / maxHp, 6, options.glyphs)} ${save.hero.hp}/${maxHp}`,
  ]
  const gear = gearGlyphs(save, options.glyphs)

  if (gear !== '') pieces.push(gear)
  if (save.encounter !== null) {
    pieces.push(`${isAscii ? '!' : '⚔'} ${save.encounter.foe} ${save.encounter.hp}/${save.encounter.maxHp}`)
  }

  pieces.push(`${isAscii ? 'g' : '◆'} ${commaOf(save.hero.gold)}`)

  let line = pieces.join(' · ')

  while (clip(line, columns) !== line && pieces.length > 2) {
    pieces.pop()
    line = pieces.join(' · ')
  }

  return clip(line, columns)
}

/** The band's own row, placed under whatever the engine and the other mods draw there. */
export function bandView(
  kit: Kit,
  save: Save,
  options: Options,
  columns: number,
  theirs: RenderElement | null,
): RenderElement {
  const { Box, Text } = kit

  return (
    <Box flexDirection="column">
      {theirs}
      <Text wrap="truncate-end">{bandLine(save, options, columns)}</Text>
    </Box>
  )
}

/** The pane's minimized form on the desktop app: what reads at a glance, and nothing to click. */
export function widgetView(kit: Kit, save: Save, options: Options): RenderElement {
  const { Box, Text } = kit
  const maxHp = maxHpOf(save)

  return (
    <Box flexDirection="column">
      <Text bold>{`Lv.${save.hero.level} ${classOf(save)}`}</Text>
      <Text>{`${options.glyphs === 'ascii' ? 'HP' : '♥'} ${save.hero.hp}/${maxHp}`}</Text>
    </Box>
  )
}

function tabsOf(kit: Kit, tab: Tab, actions: PaneActions): RenderElement {
  const { Box, Button } = kit
  const entries: readonly { id: Tab; label: string; hotkey: string }[] = [
    { id: 'hero', label: 'Hero', hotkey: '1' },
    { id: 'inventory', label: 'Inventory', hotkey: '2' },
    { id: 'log', label: 'Loot log', hotkey: '3' },
  ]

  return (
    <Box>
      {entries.map(entry => (
        <Button key={entry.id} plain hotkey={entry.hotkey} dimColor={entry.id !== tab} onPress={() => actions.tab(entry.id)}>
          {entry.id === tab ? `[${entry.label}]` : ` ${entry.label} `}
        </Button>
      ))}
    </Box>
  )
}

function heroTab(kit: Kit, save: Save, options: Options, columns: number): RenderElement {
  const { Box, Text } = kit
  const level = save.hero.level
  const need = xpToNext(level)
  const maxHp = maxHpOf(save)
  const isAscii = options.glyphs === 'ascii'
  const isWide = columns >= 48

  const stats = (
    <Box flexDirection="column">
      <Text bold>{`Lv.${level} ${classOf(save)}`}</Text>
      <Text dimColor>{save.hero.name}</Text>
      <Text>{`XP ${barOf(need === 0 ? 1 : save.hero.xp / need, 12, options.glyphs)} ${need === 0 ? 'MAX' : `${save.hero.xp}/${need}`}`}</Text>
      <Text>{`HP ${barOf(maxHp === 0 ? 0 : save.hero.hp / maxHp, 12, options.glyphs)} ${save.hero.hp}/${maxHp}`}</Text>
      <Text>{`${isAscii ? 'g' : '◆'} ${commaOf(save.hero.gold)} gold`}</Text>
      {save.encounter !== null && (
        <Text color="warning">{`${isAscii ? '!' : '⚔'} ${save.encounter.foe} ${save.encounter.hp}/${save.encounter.maxHp}`}</Text>
      )}
    </Box>
  )

  const gear = (
    <Box flexDirection="column">
      {SLOT_ORDER.map(slot => {
        const item = itemOf(save.equipped[slot])

        return (
          <Box key={slot}>
            <Text dimColor>{`${fit(SLOT_LABELS[slot], 10)} `}</Text>
            {item === null ? (
              <Text dimColor>—</Text>
            ) : (
              <Text color={TIER_COLORS[item.tier]}>{`${glyphOf(item, options.glyphs)} ${item.name} (${perkText(item.perk)})`}</Text>
            )}
          </Box>
        )
      })}
    </Box>
  )

  return (
    <Box flexDirection="column">
      <Box flexDirection={isWide ? 'row' : 'column'} columnGap={3}>
        <Box flexDirection="column">
          {spriteOf(level).map((line, index) => (
            <Text key={`sprite-${index}`} color="claude">
              {line}
            </Text>
          ))}
        </Box>
        {stats}
      </Box>
      <Box marginTop={1} flexDirection="column">
        {gear}
      </Box>
      <Box marginTop={1}>
        <Text dimColor wrap="truncate-end">
          {`${save.stats.edits} edits · ${save.stats.testsGreen} green · ${save.stats.testsRed} red · ${save.stats.commits} commits · ${save.stats.foes} foes`}
        </Text>
      </Box>
      {save.streak > 1 && <Text color="success">{`Green streak ${save.streak}`}</Text>}
    </Box>
  )
}

function inventoryTab(kit: Kit, save: Save, options: Options, actions: PaneActions): RenderElement {
  const { Box, Text, Button } = kit
  const rows: RenderElement[] = []

  for (const slot of SLOT_ORDER) {
    const owned = save.inventory
      .map(entry => itemOf(entry.itemId))
      .filter((item): item is Item => item !== null && item.slot === slot)
      .sort((left, right) => TIER_RANK[right.tier] - TIER_RANK[left.tier] || left.name.localeCompare(right.name))

    if (owned.length === 0) continue

    rows.push(
      <Text key={`slot-${slot}`} bold>
        {SLOT_LABELS[slot]}
      </Text>,
    )

    for (const item of owned) {
      const isEquipped = save.equipped[slot] === item.id

      rows.push(
        <Box key={item.id}>
          <Text color={TIER_COLORS[item.tier]}>{`${glyphOf(item, options.glyphs)} ${fit(item.name, 22)}`}</Text>
          <Text dimColor>{` ${fit(TIER_LABELS[item.tier], 9)} ${fit(perkText(item.perk), 24)}  `}</Text>
          {isEquipped ? (
            <Button key={`${item.id}-off`} plain onPress={() => actions.unequip(slot)}>
              equipped · take off
            </Button>
          ) : (
            <Button key={`${item.id}-on`} plain onPress={() => actions.equip(slot, item.id)}>
              equip
            </Button>
          )}
        </Box>,
      )
    }
  }

  if (rows.length === 0) {
    return (
      <Box flexDirection="column">
        <Text dimColor>Nothing yet. A clean edit, a green test run or a commit can drop gear.</Text>
      </Box>
    )
  }

  return <Box flexDirection="column">{rows}</Box>
}

function logTab(kit: Kit, save: Save, now: number): RenderElement {
  const { Box, Text } = kit
  const entries = save.log.slice(0, Math.min(LOG_LIMIT, 14))

  if (entries.length === 0) {
    return (
      <Box>
        <Text dimColor>No deeds yet.</Text>
      </Box>
    )
  }

  return (
    <Box flexDirection="column">
      {entries.map((entry, index) => (
        <Box key={`log-${index}`}>
          <Text dimColor>{`${fit(agoOf(entry.at, now), 4)}  `}</Text>
          <Text>{entry.text}</Text>
        </Box>
      ))}
    </Box>
  )
}

/** The whole pane: the tab row, the chosen tab, and one hint line. */
export function paneView(
  kit: Kit,
  save: Save,
  options: Options,
  tab: Tab,
  actions: PaneActions,
  columns: number,
  now: number,
): RenderElement {
  const { Box, Text } = kit
  const body =
    tab === 'inventory'
      ? inventoryTab(kit, save, options, actions)
      : tab === 'log'
        ? logTab(kit, save, now)
        : heroTab(kit, save, options, columns)

  return (
    <Box flexDirection="column">
      {tabsOf(kit, tab, actions)}
      <Box marginTop={1} flexDirection="column">
        {body}
      </Box>
      <Box marginTop={1}>
        <Text dimColor wrap="truncate-end">
          {clip('/quest · /inv · /equip <slot> <item> · /card — Esc closes', columns)}
        </Text>
      </Box>
    </Box>
  )
}
