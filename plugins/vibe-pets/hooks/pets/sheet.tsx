/* @jsxRuntime classic */
/* @jsx h */
/* @jsxFrag Fragment */
import type { Elements, RenderElement } from 'claude-code'

import {
  AFFINITY_COLORS,
  AFFINITY_LABELS,
  RARITY_COLORS,
  RARITY_LABELS,
  RARITY_RANK,
  SPECIES,
  speciesOf,
} from './catalog'
import { HATCH_COST, LOG_LIMIT, MAX_STARS } from './constants'
import { activeOwned, completionOf, goalOf } from './engine'
import { rankOf } from './rank'
import { titledName } from './names'
import type { Options } from './settings'
import { spriteLines, spriteRuns } from './sprite'
import { agoOf, barOf, clip, commaOf, eggTellOf, fit, starsOf } from './text'
import type { ActionKind, Hatch, Owned, Save, Species, Tab } from './types'
/** The elements this mod draws with everywhere. `Progress` stays out so the bar reads the same on every surface. */
export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type PaneActions = {
  tab: (next: Tab) => void
  focus: (speciesId: string) => void
}

function separatorOf(options: Options): string {
  return options.glyphs === 'ascii' ? ' | ' : ' · '
}

const GAIN_COLORS: Record<ActionKind, string> = {
  edit: 'suggestion',
  delete: 'warning',
  'test-green': 'success',
  'test-red': 'inactive',
  commit: 'warning',
  bash: 'inactive',
}

/** Cut to fit, and keep the ascii mode free of typographic punctuation. */
function cutTo(text: string, columns: number, options: Options): string {
  const cut = clip(text, columns)

  return options.glyphs === 'ascii' ? cut.replaceAll('…', '~') : cut
}

function familiarOf(save: Save): { owned: Owned; species: Species } | null {
  const owned = activeOwned(save)
  const species = owned === null ? null : speciesOf(owned.speciesId)

  return owned === null || species === null ? null : { owned, species }
}

/**
 * One status line, cut to `columns`. The pieces that matter most come first,
 * so what a narrow terminal loses is the tail.
 */
export function bandLine(save: Save, options: Options, columns: number): string {
  const familiar = familiarOf(save)
  const mark = options.glyphs === 'ascii' ? '*' : '🧬'
  const stars = familiar === null ? '' : ` ${starsOf(familiar.owned.stars, options.glyphs)}`
  const tell = eggTellOf(save.progress)
  const { found } = completionOf(save)
  const separator = separatorOf(options)
  const pieces: string[] = [
    `${mark} ${familiar?.species.name ?? 'Unhatched'}${stars}`,
    `${barOf(save.progress / HATCH_COST, 7, options.glyphs)} ${save.progress}/${HATCH_COST}${tell === null ? '' : `${separator}${tell}`}`,
    `${commaOf(found)} found`,
  ]

  let line = pieces.join(separator)

  while (clip(line, columns) !== line && pieces.length > 2) {
    pieces.pop()
    line = pieces.join(separator)
  }

  return cutTo(line, columns, options)
}

/** The one line a hatch leaves on the band: what it was, and what it became. */
export function ceremonyLine(hatch: Hatch, options: Options): string {
  const star = options.glyphs === 'ascii' ? '*' : '★'
  const separator = separatorOf(options)

  if (hatch.isNew) return `${hatch.isAnomaly ? 'ANOMALY' : 'NEW'}${separator}${hatch.species.name} hatched!`
  if (hatch.stars >= MAX_STARS) return `${hatch.species.name} is prismatic ${options.glyphs === 'ascii' ? '*' : '✦'}`

  return `${hatch.species.name} reached ${star.repeat(hatch.stars)}`
}

/** The band's own row, placed under whatever the engine and the other mods draw there. */
export function bandView(
  kit: Kit,
  save: Save,
  options: Options,
  columns: number,
  theirs: RenderElement | null,
  ceremony: Hatch | null,
  gain: { label: string; kind: ActionKind } | null,
): RenderElement {
  const { Box, Text } = kit

  return (
    <Box flexDirection="column">
      {theirs}
      {ceremony === null ? null : (
        <Text color={RARITY_COLORS[ceremony.species.rarity]} wrap="truncate-end">
          {ceremonyLine(ceremony, options)}
        </Text>
      )}
      {gain === null ? null : <Text color={GAIN_COLORS[gain.kind]}>{gain.label}</Text>}
      <Text wrap="truncate-end">{bandLine(save, options, columns)}</Text>
    </Box>
  )
}

/** The pane's minimized form on the desktop app: what reads at a glance, and nothing to click. */
export function widgetView(kit: Kit, save: Save, options: Options): RenderElement {
  const { Box, Text } = kit
  const familiar = familiarOf(save)
  const crown = familiar !== null && familiar.owned.stars >= MAX_STARS ? (options.glyphs === 'ascii' ? ' *' : ' ✦') : ''

  return (
    <Box flexDirection="column">
      <Text bold>{`${familiar?.species.name ?? 'No pet yet'}${crown}`}</Text>
      <Text>{`${barOf(save.progress / HATCH_COST, 8, options.glyphs)} ${save.progress}/${HATCH_COST}`}</Text>
    </Box>
  )
}

function tabsOf(kit: Kit, tab: Tab, actions: PaneActions): RenderElement {
  const { Box, Button } = kit
  const entries: readonly { id: Tab; label: string; hotkey: string }[] = [
    { id: 'familiar', label: 'Familiar', hotkey: '1' },
    { id: 'guide', label: 'Field guide', hotkey: '2' },
    { id: 'log', label: 'Log', hotkey: '3' },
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

function familiarTab(kit: Kit, save: Save, options: Options, columns: number): RenderElement {
  const { Box, Text } = kit
  const familiar = familiarOf(save)
  const { found, total } = completionOf(save)

  if (familiar === null) {
    return (
      <Box flexDirection="column">
        <Text bold>Your guide is empty.</Text>
        <Text dimColor>A starter appears when the save store is available.</Text>
      </Box>
    )
  }

  const { owned, species } = familiar
  const isWide = columns >= 52
  const rank = rankOf(save.stats.hatches)
  const isPrismatic = owned.stars >= MAX_STARS
  const tell = eggTellOf(save.progress)
  const separator = separatorOf(options)

  return (
    <Box flexDirection="column">
      <Box flexDirection={isWide ? 'row' : 'column'} columnGap={3}>
        {options.glyphs === 'ascii' ? (
          <Box flexDirection="column">
            {spriteLines(species, owned.genomeSeed, owned.stars >= MAX_STARS).map((line, index) => (
              <Text key={`sprite-${index}`} color="claude">
                {line}
              </Text>
            ))}
          </Box>
        ) : (
          <Box flexDirection="column">
            {spriteRuns(species, owned.stars >= MAX_STARS).map((row, rowIndex) => (
              <Box key={`sprite-${rowIndex}`} flexDirection="row">
                {row.map((run, runIndex) => (
                  <Text key={`run-${runIndex}`} color={run.color} backgroundColor={run.backgroundColor}>
                    {run.text}
                  </Text>
                ))}
              </Box>
            ))}
          </Box>
        )}
        <Box flexDirection="column">
          <Text bold wrap="truncate-end">
            {`${isPrismatic ? (options.glyphs === 'ascii' ? '+ ' : '✦ ') : ''}${titledName(species.name, owned.genomeSeed)}`}
          </Text>
          <Text color={RARITY_COLORS[species.rarity]}>
            {`${RARITY_LABELS[species.rarity]}${separator}${AFFINITY_LABELS[species.affinity]}`}
          </Text>
          <Text color={AFFINITY_COLORS[species.affinity]}>{starsOf(owned.stars, options.glyphs)}</Text>
          <Text dimColor wrap="truncate-end">
            {species.flavor}
          </Text>
        </Box>
      </Box>
      <Box marginTop={1}>
        <Text>{`Egg ${barOf(save.progress / HATCH_COST, 12, options.glyphs)} ${save.progress}/${HATCH_COST}${tell === null ? '' : `${separator}${tell}`}`}</Text>
      </Box>
      <Text color="suggestion">
        {`${rank.name} · Lv. ${rank.level}${rank.nextName === null ? '' : `${separator}${rank.toNext} to ${rank.nextName}`}`}
      </Text>
      <Text color="suggestion">{`Next: ${goalOf(save) ?? 'Field guide complete'}`}</Text>
      {save.hatches === 0 ? (
        <Text dimColor wrap="truncate-end">
          {`Every edit, green test and commit fills the egg. ${HATCH_COST} points hatches a pet.`}
        </Text>
      ) : null}
      <Text dimColor>{`Found ${commaOf(found)} of ${commaOf(total)}${separator}${commaOf(save.stats.hatches)} hatches`}</Text>
      <Text dimColor wrap="truncate-end">
        {`${commaOf(save.stats.edits)} edits${separator}${commaOf(save.stats.testsGreen)} green${separator}${commaOf(save.stats.commits)} commits`}
      </Text>
    </Box>
  )
}

function guideTab(kit: Kit, save: Save, options: Options, actions: PaneActions, columns: number): RenderElement {
  const { Box, Text, Button } = kit
  const { found, total } = completionOf(save)
  const isNarrow = columns < 44
  const ordered = [...SPECIES].sort(
    (left, right) => RARITY_RANK[right.rarity] - RARITY_RANK[left.rarity] || left.name.localeCompare(right.name),
  )
  const rows: RenderElement[] = [
    <Text key="guide-head" dimColor>
      {`Found ${commaOf(found)} / ${commaOf(total)}  ${barOf(found / total, 12, options.glyphs)}`}
    </Text>,
    <Text key="guide-hint" dimColor>{`duplicates add stars`}</Text>,
  ]

  for (const species of ordered) {
    const owned = save.roster.find(entry => entry.speciesId === species.id)
    const icon = options.glyphs === 'ascii' ? `[${species.ascii}]` : species.glyph

    if (owned === undefined) {
      rows.push(
        <Box key={species.id}>
          <Text dimColor>{`?  ${fit('???', isNarrow ? 8 : 16)} not seen`}</Text>
        </Box>,
      )

      continue
    }

    const isActive = save.activeSpeciesId === species.id

    if (isNarrow) {
      rows.push(
        <Box key={species.id}>
          <Text color={RARITY_COLORS[species.rarity]}>
            {`${icon} ${fit(species.name, 8)} ${starsOf(owned.stars, options.glyphs)} `}
          </Text>
          {isActive ? (
            <Text color="success">active</Text>
          ) : (
            <Button key={`${species.id}-focus`} plain onPress={() => actions.focus(species.id)}>
              set
            </Button>
          )}
        </Box>,
      )

      continue
    }

    rows.push(
      <Box key={species.id}>
        <Text color={RARITY_COLORS[species.rarity]}>{`${icon} ${fit(species.name, 16)}`}</Text>
        <Text dimColor>{` ${fit(RARITY_LABELS[species.rarity], 9)} ${starsOf(owned.stars, options.glyphs)}  `}</Text>
        <Text color="suggestion">{owned.stars >= MAX_STARS ? (options.glyphs === 'ascii' ? '* ' : '✦ ') : '  '}</Text>
        {isActive ? (
          <Text color="success">active</Text>
        ) : (
          <Button key={`${species.id}-focus`} plain onPress={() => actions.focus(species.id)}>
            set active
          </Button>
        )}
      </Box>,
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
    tab === 'guide'
      ? guideTab(kit, save, options, actions, columns)
      : tab === 'log'
        ? logTab(kit, save, now)
        : familiarTab(kit, save, options, columns)

  return (
    <Box flexDirection="column">
      {tabsOf(kit, tab, actions)}
      <Box marginTop={1} flexDirection="column">
        {body}
      </Box>
      <Box marginTop={1}>
        <Text dimColor wrap="truncate-end">
          {cutTo(options.glyphs === 'ascii' ? '/pets | /card - Esc closes' : '/pets · /card — Esc closes', columns, options)}
        </Text>
      </Box>
    </Box>
  )
}
