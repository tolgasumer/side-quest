import { AFFINITY_LABELS, RARITY_LABELS, speciesOf } from './catalog'
import { HATCH_COST } from './constants'
import { activeOwned, completionOf } from './engine'
import type { Options } from './settings'
import { spriteLines } from './sprite'
import { barOf, cellsOf, clip, commaOf, fit, starsOf } from './text'
import type { Save } from './types'

const CARD_WIDTH = 44

function lineOf(text: string, width: number): string {
  return `| ${fit(text, width - 4)} |`
}

function ruleOf(width: number): string {
  return `+${'-'.repeat(width - 2)}+`
}

/** A shareable card, plain ASCII so it pastes into a chat window without breaking. */
export function cardText(save: Save, options: Options): string {
  const width = CARD_WIDTH
  const active = activeOwned(save)
  const species = active === null ? null : speciesOf(active.speciesId)
  const { found, total } = completionOf(save)
  const rows: string[] = [ruleOf(width), lineOf('CLAUDE QUEST · FIELD CARD', width), ruleOf(width)]

  rows.push(lineOf(`Keeper    ${options.keeperName}`, width))

  if (active !== null && species !== null) {
    rows.push(lineOf(`Familiar  ${species.name}`, width))
    rows.push(
      lineOf(
        `${fit(RARITY_LABELS[species.rarity], 9)} ${fit(AFFINITY_LABELS[species.affinity], 7)} ${starsOf(active.stars, 'ascii')}`,
        width,
      ),
    )

    for (const line of spriteLines(species, active.genomeSeed, active.stars >= 3)) {
      rows.push(lineOf(`  ${line}`, width))
    }
  } else {
    rows.push(lineOf('Familiar  —', width))
  }

  rows.push(ruleOf(width))
  rows.push(lineOf(`Egg       ${barOf(save.progress / HATCH_COST, 10, options.glyphs)} ${save.progress}/${HATCH_COST}`, width))
  rows.push(lineOf(`Found     ${commaOf(found)} / ${commaOf(total)} species`, width))
  rows.push(
    lineOf(
      `Work      ${commaOf(save.stats.edits)} edits · ${commaOf(save.stats.testsGreen)} green · ${commaOf(save.stats.commits)} commits`,
      width,
    ),
  )
  rows.push(ruleOf(width))

  return rows.join('\n')
}

/** One line to paste under a pull request or in a message. */
export function footerLine(save: Save, options: Options): string {
  const active = activeOwned(save)
  const species = active === null ? null : speciesOf(active.speciesId)
  const { found, total } = completionOf(save)
  const mark = options.glyphs === 'ascii' ? '*' : '🧬'
  const familiar =
    active === null || species === null
      ? 'No patchling yet'
      : `${species.name} ${starsOf(active.stars, options.glyphs)}`

  return [
    `${mark} ${familiar}`,
    `${commaOf(found)}/${commaOf(total)} found`,
    `${commaOf(save.stats.edits)} edits · ${commaOf(save.stats.testsGreen)} green`,
  ].join(' · ')
}

/** The card as one screen: the box, then a dim hint on how to get the next one. */
export function cardHint(columns: number): string {
  return clip('Share with /card --footer for a one-line version', columns)
}

export function cardWidth(): number {
  return CARD_WIDTH
}

export function cardCells(text: string): number {
  return Math.max(...text.split('\n').map(cellsOf))
}
