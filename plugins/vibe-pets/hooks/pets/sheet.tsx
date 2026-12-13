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
import { typeCollectionsOf } from './collections'
import { activeOwned, completionOf, goalOf } from './engine'
import { keepsakeOptionsOf } from './keepsake'
import { rankOf } from './rank'
import { petNameOf, petTitleOf } from './names'
import type { Postcard } from './postcard'
import type { Options } from './settings'
import { spriteLines, spriteRuns } from './sprite'
import { stageFlavorOf, stageLabelOf, stageMarkOf, stageOf } from './stage'
import { agoOf, barOf, cellsOf, clip, commaOf, eggBarOf, eggTellOf, fit, starsOf } from './text'
import type { ActionKind, Hatch, Owned, Save, Species, Tab } from './types'
/** The elements this mod draws with everywhere. `Progress` stays out so the bar reads the same on every surface. */
export type Kit = Pick<Elements['terminal'], 'Box' | 'Text' | 'Button'>

export type PaneActions = {
  tab: (next: Tab) => void
  focus: (speciesId: string) => void
  keepsake: (speciesId: string) => void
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

type BandRun = { text: string; color?: string; dim?: boolean; bold?: boolean }

const BAND_GOLD = 'warning'

function bandRun(text: string, color?: string, dim = false, bold = false): BandRun {
  return { text, color, dim, bold }
}

function sameStyle(left: BandRun, right: BandRun): boolean {
  return left.color === right.color && left.dim === right.dim && left.bold === right.bold
}

/** The egg bar as colored runs: element fill, a gold leading edge, dim empty cells. */
function barRuns(bar: string, fill: string, glow: boolean): BandRun[] {
  const chars = [...bar]
  const solid: number[] = []

  chars.forEach((char, index) => {
    if (char === '█' || char === '=' || char === '╲' || char === '\\') solid.push(index)
  })

  const lit = new Set(solid.slice(glow ? -2 : -1))
  const runs: BandRun[] = []

  chars.forEach((char, index) => {
    const crack = char === '╲' || char === '\\'
    const filled = char === '█' || char === '='
    const next = crack
      ? bandRun(char, BAND_GOLD, false, true)
      : filled
        ? bandRun(char, lit.has(index) ? BAND_GOLD : fill, false, lit.has(index))
        : bandRun(char, undefined, true)
    const last = runs.at(-1)

    if (last !== undefined && sameStyle(last, next)) last.text += next.text
    else runs.push(next)
  })

  return runs
}

/** Cut the runs to `columns`, keeping the colors of the part that survives. */
function clipRuns(runs: BandRun[], columns: number, ascii: boolean): BandRun[] {
  const out: BandRun[] = []
  let used = 0

  for (const run of runs) {
    const room = columns - used

    if (room <= 0) break

    const text = ascii ? clip(run.text, room).replaceAll('…', '~') : clip(run.text, room)

    if (text !== '') out.push({ ...run, text })

    used += cellsOf(text)

    if (text !== run.text) break
  }

  return out
}

/**
 * The band's runs, tail-first trimmed so a narrow terminal keeps the pet and
 * the egg. Colors are semantic: the element owns the pet and the fill, gold
 * owns the stars and the leading edge, and metadata stays dim.
 */
function bandRuns(save: Save, options: Options, columns: number, glow = false): BandRun[] {
  const familiar = familiarOf(save)
  const separator = separatorOf(options)
  const ascii = options.glyphs === 'ascii'
  const { found } = completionOf(save)
  const tell = eggTellOf(save.progress)
  const mark = familiar === null ? (ascii ? '*' : '🥚') : ascii ? '*' : familiar.species.glyph
  const ink = familiar === null ? undefined : AFFINITY_COLORS[familiar.species.affinity]

  const pet: BandRun[] = [
    bandRun(`${mark} `),
    ...(familiar === null
      ? [bandRun('Unhatched', undefined, true)]
      : [
          bandRun(petNameOf(familiar.owned, familiar.species), ink, false, true),
          bandRun(` ${starsOf(familiar.owned.stars, options.glyphs)}`, BAND_GOLD),
        ]),
  ]
  const egg: BandRun[] = [
    bandRun(separator, undefined, true),
    ...barRuns(eggBarOf(save.progress, 7, options.glyphs), ink ?? 'inactive', glow),
    bandRun(` ${save.progress}/${HATCH_COST}`, undefined, true),
    ...(tell === null ? [] : [bandRun(`${separator}${tell}`, BAND_GOLD, false, true)]),
  ]
  const tail: BandRun[] = [bandRun(`${separator}${commaOf(found)} found`, undefined, true)]
  let groups = [pet, egg, tail]

  while (groups.length > 2 && cellsOf(groups.flat().map(run => run.text).join('')) > columns) {
    groups = groups.slice(0, -1)
  }

  return clipRuns(groups.flat(), columns, ascii)
}

/**
 * One status line, cut to `columns`. The pieces that matter most come first,
 * so what a narrow terminal loses is the tail.
 */
export function bandLine(save: Save, options: Options, columns: number): string {
  return bandRuns(save, options, columns).map(run => run.text).join('')
}

/** The one line a hatch leaves on the band: what it was, and what it became. */
export function ceremonyLine(hatch: Hatch, options: Options): string {
  const star = options.glyphs === 'ascii' ? '*' : '★'
  const radiant = options.glyphs === 'ascii' ? '*' : '✦'
  const separator = separatorOf(options)

  if (hatch.isNew) return `${hatch.isAnomaly ? 'MYTHIC' : 'NEW'}${separator}${hatch.name} hatched!`
  if (hatch.stars >= MAX_STARS) {
    return hatch.isEvolution
      ? `${hatch.name} became radiant ${radiant}`
      : `${hatch.name} is already radiant`
  }
  if (hatch.stars === 2) return `${hatch.name} grew up!`

  return `${hatch.name} reached ${star.repeat(hatch.stars)}`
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
  const ascii = options.glyphs === 'ascii'
  const spark = ascii ? '*' : '✦'
  const dust = ascii ? '.' : '✧'
  const burst = ceremony !== null && (ceremony.isNew || ceremony.isEvolution)
  const runs = bandRuns(save, options, columns, gain !== null)

  return (
    <Box flexDirection="column">
      {theirs}
      {ceremony === null ? null : (
        <Text wrap="truncate-end">
          {burst ? <Text color={BAND_GOLD}>{`${spark} ${dust} `}</Text> : null}
          <Text color={RARITY_COLORS[ceremony.species.rarity]} bold>
            {ceremonyLine(ceremony, options)}
          </Text>
          {burst ? <Text color={BAND_GOLD}>{` ${dust} ${spark}`}</Text> : null}
        </Text>
      )}
      {gain === null ? null : (
        <Text>
          <Text color={BAND_GOLD}>{`${spark} `}</Text>
          <Text color={GAIN_COLORS[gain.kind]} bold>
            {gain.label}
          </Text>
        </Text>
      )}
      <Text wrap="truncate-end">
        {runs.map((run, index) => (
          <Text key={`band-${index}`} color={run.color} dimColor={run.dim} bold={run.bold}>
            {run.text}
          </Text>
        ))}
      </Text>
    </Box>
  )
}

/** The pane's minimized form on the desktop app: what reads at a glance, and nothing to click. */
export function widgetView(kit: Kit, save: Save, options: Options): RenderElement {
  const { Box, Text } = kit
  const familiar = familiarOf(save)
  const mark = familiar === null ? '' : stageMarkOf(familiar.owned.stars, options.glyphs === 'ascii')
  const crown = mark === '' ? '' : ` ${mark}`

  return (
    <Box flexDirection="column">
      <Text bold color={familiar === null ? undefined : AFFINITY_COLORS[familiar.species.affinity]}>
        {`${familiar === null ? 'No pet yet' : petNameOf(familiar.owned, familiar.species)}${crown}`}
      </Text>
      <Text>{`${eggBarOf(save.progress, 8, options.glyphs)} ${save.progress}/${HATCH_COST}`}</Text>
    </Box>
  )
}

function tabsOf(kit: Kit, tab: Tab, actions: PaneActions): RenderElement {
  const { Box, Button } = kit
  const entries: readonly { id: Tab; label: string; hotkey: string }[] = [
    { id: 'familiar', label: 'Pet', hotkey: '1' },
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

function familiarTab(
  kit: Kit,
  save: Save,
  options: Options,
  actions: PaneActions,
  columns: number,
  visitor: Postcard | null,
): RenderElement {
  const { Box, Text, Button } = kit
  const familiar = familiarOf(save)
  const { found, total } = completionOf(save)

  if (familiar === null) {
    return (
      <Box flexDirection="column">
        <Text bold>No pets yet.</Text>
        <Text dimColor>A starter arrives with your first project.</Text>
      </Box>
    )
  }

  const { owned, species } = familiar
  const isWide = columns >= 52
  const rank = rankOf(save.stats.hatches)
  const stage = stageOf(owned.stars)
  const stageLabel = stageLabelOf(owned.stars)
  const stageMark = stageMarkOf(owned.stars, options.glyphs === 'ascii')
  const tell = eggTellOf(save.progress)
  const separator = separatorOf(options)
  const keepsakeOptions = keepsakeOptionsOf(save)
  const guest = visitor === null ? null : speciesOf(visitor.s)
  const guestStage = visitor === null ? 1 : stageOf(visitor.st)
  const guestStageLabel = visitor === null ? '' : stageLabelOf(visitor.st)

  return (
    <Box flexDirection="column">
      <Box flexDirection={isWide ? 'row' : 'column'} columnGap={3}>
        {options.glyphs === 'ascii' ? (
          <Box flexDirection="column">
            {spriteLines(species, owned.genomeSeed, stage).map((line, index) => (
              <Text key={`sprite-${index}`} color="claude">
                {line}
              </Text>
            ))}
          </Box>
        ) : (
          <Box flexDirection="column">
            {spriteRuns(species, stage).map((row, rowIndex) => (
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
            {`${stageMark === '' ? '' : `${stageMark} `}${petTitleOf(owned, species)}`}
          </Text>
          <Text color={RARITY_COLORS[species.rarity]}>
            {`${RARITY_LABELS[species.rarity]}${separator}${AFFINITY_LABELS[species.affinity]}${
              stageLabel === '' ? '' : `${separator}${stageLabel}`
            }`}
          </Text>
          <Text color={AFFINITY_COLORS[species.affinity]}>{starsOf(owned.stars, options.glyphs)}</Text>
          <Text dimColor wrap="truncate-end">
            {stageFlavorOf(species, stage)}
          </Text>
        </Box>
      </Box>
      <Box marginTop={1}>
        <Text>{`Egg ${eggBarOf(save.progress, 12, options.glyphs)} ${save.progress}/${HATCH_COST}${tell === null ? '' : `${separator}${tell}`}`}</Text>
      </Box>
      <Text color="suggestion">
        {`${rank.name} · Lv. ${rank.level}${rank.nextName === null ? '' : `${separator}${rank.toNext} to ${rank.nextName}`}`}
      </Text>
      {save.keepsake !== undefined && save.keepsake !== null && keepsakeOptions.length > 0 ? (
        <Box flexDirection="column" marginTop={1}>
          <Text bold>Keepsake egg</Text>
          <Text dimColor>
            {save.keepsake.chosen === null ? 'Pick one for the next hatch.' : 'Chosen. Fill the egg to hatch it.'}
          </Text>
          {keepsakeOptions.map((option, index) => {
            const ours = save.roster.find(entry => entry.speciesId === option.id)
            const label = `${RARITY_LABELS[option.rarity]}${separator}${AFFINITY_LABELS[option.affinity]}${
              ours === undefined ? '' : ` ${starsOf(ours.stars, options.glyphs)}`
            }`

            return (
              <Button key={`${option.id}-keepsake`} plain onPress={() => actions.keepsake(option.id)}>
                {`${save.keepsake?.chosen === option.id ? '[x]' : '[ ]'} ${index + 1}. ${label}`}
              </Button>
            )
          })}
        </Box>
      ) : null}
      {guest !== null && visitor !== null ? (
        <Box flexDirection="column" marginTop={1}>
          <Text bold>{`${guest.glyph} ${visitor.t}`}</Text>
          <Text color={RARITY_COLORS[guest.rarity]}>
            {`${RARITY_LABELS[guest.rarity]}${separator}${AFFINITY_LABELS[guest.affinity]}${
              guestStageLabel === '' ? '' : `${separator}${guestStageLabel}`
            }${separator}${starsOf(visitor.st, options.glyphs)}`}
          </Text>
          <Text dimColor>
            {`Visiting${visitor.p === undefined ? '' : ` from ${visitor.p}`}${visitor.h > 0 ? `${separator}${visitor.h} hatches` : ''}`}
          </Text>
          <Text dimColor wrap="truncate-end">
            {stageFlavorOf(guest, guestStage)}
          </Text>
          <Text dimColor>not part of your guide</Text>
        </Box>
      ) : null}
      <Text color="suggestion">{`Next: ${goalOf(save) ?? 'Field guide complete'}`}</Text>
      {save.hatches === 0 ? (
        <Text dimColor wrap="truncate-end">
          {`Every edit, passing test and commit fills the egg. ${HATCH_COST} points hatches a pet.`}
        </Text>
      ) : null}
      <Text dimColor>{`Found ${commaOf(found)} of ${commaOf(total)}${separator}${commaOf(save.stats.hatches)} hatches`}</Text>
      <Text dimColor wrap="truncate-end">
        {`${commaOf(save.stats.edits)} edits${separator}${commaOf(save.stats.testsGreen)} tests${separator}${commaOf(save.stats.commits)} commits`}
      </Text>
    </Box>
  )
}

function guideTab(kit: Kit, save: Save, options: Options, actions: PaneActions, columns: number): RenderElement {
  const { Box, Text, Button } = kit
  const { found, total } = completionOf(save)
  const isNarrow = columns < 44
  const separator = separatorOf(options)
  const typeMark = options.glyphs === 'ascii' ? '+' : '✓'
  const types = typeCollectionsOf(save)
    .map(collection => `${collection.label}${collection.complete ? typeMark : ''}`)
    .join(separator)
  const ordered = [...SPECIES].sort(
    (left, right) => RARITY_RANK[right.rarity] - RARITY_RANK[left.rarity] || left.name.localeCompare(right.name),
  )
  const rows: RenderElement[] = [
    <Text key="guide-head" dimColor>
      {`Found ${commaOf(found)} / ${commaOf(total)}  ${barOf(found / total, 12, options.glyphs)}`}
    </Text>,
    <Text key="guide-types" dimColor wrap="truncate-end">{`Types  ${types}`}</Text>,
    <Text key="guide-hint" dimColor>{`duplicates grow them up`}</Text>,
  ]

  for (const species of ordered) {
    const owned = save.roster.find(entry => entry.speciesId === species.id)
    const icon = options.glyphs === 'ascii' ? `[${species.ascii}]` : species.glyph

    if (owned === undefined) {
      rows.push(
        <Box key={species.id}>
          <Text dimColor>{`?  ${fit('???', isNarrow ? 8 : 16)} `}</Text>
          <Text color={AFFINITY_COLORS[species.affinity]}>{AFFINITY_LABELS[species.affinity]}</Text>
        </Box>,
      )

      continue
    }

    const isActive = save.activeSpeciesId === species.id
    const stageMark = stageMarkOf(owned.stars, options.glyphs === 'ascii')

    if (isNarrow) {
      rows.push(
        <Box key={species.id}>
          <Text color={RARITY_COLORS[species.rarity]}>
            {`${icon} ${fit(petNameOf(owned, species), 8)} `}
          </Text>
          <Text dimColor>{`${fit(AFFINITY_LABELS[species.affinity], 6)} `}</Text>
          <Text color={RARITY_COLORS[species.rarity]}>{starsOf(owned.stars, options.glyphs)} </Text>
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
        <Text color={RARITY_COLORS[species.rarity]}>{`${icon} ${fit(petNameOf(owned, species), 16)}`}</Text>
        <Text dimColor>{` ${fit(RARITY_LABELS[species.rarity], 9)}`}</Text>
        <Text dimColor>{` ${fit(AFFINITY_LABELS[species.affinity], 7)}`}</Text>
        <Text dimColor>{` ${starsOf(owned.stars, options.glyphs)}  `}</Text>
        <Text color="suggestion">{stageMark === '' ? '  ' : `${stageMark} `}</Text>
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
  visitor: Postcard | null,
): RenderElement {
  const { Box, Text } = kit
  const body =
    tab === 'guide'
      ? guideTab(kit, save, options, actions, columns)
      : tab === 'log'
        ? logTab(kit, save, now)
        : familiarTab(kit, save, options, actions, columns, visitor)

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
