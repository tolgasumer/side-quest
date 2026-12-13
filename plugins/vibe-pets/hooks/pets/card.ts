import { AFFINITY_LABELS, RARITY_LABELS, speciesOf } from './catalog'
import { HATCH_COST } from './constants'
import { activeOwned, completionOf } from './engine'
import { petNameOf, petTitleOf } from './names'
import { rankOf } from './rank'
import { stageTitleOf } from './stage'
import type { Options } from './settings'
import { spriteStamp } from './sprite'
import { barOf, commaOf, fit, starsOf } from './text'
import type { Save } from './types'

const CARD_WIDTH = 48
const PORTRAIT_COLUMNS = 16
const LABEL_WIDTH = 8

function lineOf(text: string, width: number): string {
  return `| ${fit(text, width - 4).replaceAll('…', '~')} |`
}

function ruleOf(width: number): string {
  return `+${'-'.repeat(width - 2)}+`
}

function frameOf(width: number, edge = '='): string {
  return `+${edge.repeat(width - 2)}+`
}

/** Centers already-ASCII text inside the card's inner width. */
function centeredOf(text: string, width: number): string {
  const room = width - 4
  const pad = Math.max(0, Math.floor((room - text.length) / 2))

  return `${' '.repeat(pad)}${text}`
}

function labelOf(text: string): string {
  return fit(text.toUpperCase(), LABEL_WIDTH)
}

/**
 * Folds a person's text to printable ASCII so the card pastes cleanly even if
 * the keeper name or repo has an accent or an emoji. Accents lose their mark;
 * anything else outside ASCII becomes `?`.
 */
function asciiOf(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/gu, '?')
}

/** The repository a session runs in, from its working directory. A home or drive root has no repo name. */
export function repoNameOf(cwd: string): string | null {
  const parts = cwd.split(/[\\/]+/).filter(part => part !== '' && part !== '.')
  const last = parts.at(-1)

  if (last === undefined) return null
  if (parts.length === 1 && /^[A-Za-z]:$/.test(last)) return null

  const isHome =
    (parts.length === 3 && /^[A-Za-z]:$/.test(parts[0] ?? '') && parts[1]?.toLowerCase() === 'users') ||
    (parts.length === 2 && ['home', 'users'].includes(parts[0]?.toLowerCase() ?? ''))

  return isHome ? null : last
}

/** A shareable card, plain ASCII so it pastes into a chat window without breaking. */
export function cardText(save: Save, options: Options, repo: string | null = null): string {
  const width = CARD_WIDTH
  const active = activeOwned(save)
  const species = active === null ? null : speciesOf(active.speciesId)
  const { found, total } = completionOf(save)
  const edge = species?.rarity === 'anomaly' ? '*' : '='
  const rows: string[] = [
    frameOf(width, edge),
    lineOf(centeredOf('VIBE PETS - FIELD CARD', width), width),
    frameOf(width, edge),
  ]

  rows.push(lineOf(`${labelOf('Keeper')}  ${asciiOf(options.keeperName)}`, width))

  const repoName = asciiOf(repo?.trim() ?? '')
  const rank = rankOf(save.stats.hatches)

  if (repoName !== '') rows.push(lineOf(`${labelOf('Project')}  ${repoName}`, width))

  rows.push(lineOf(`${labelOf('Rank')}  ${rank.name} | Lv. ${rank.level}`, width))

  rows.push(ruleOf(width))

  if (active !== null && species !== null) {
    const indent = ' '.repeat(Math.max(0, Math.floor((width - 4 - PORTRAIT_COLUMNS) / 2)))

    rows.push(lineOf('', width))

    for (const line of spriteStamp(species)) rows.push(lineOf(`${indent}${line}`, width))

    rows.push(lineOf('', width))
    const stageTitle = active === null ? '' : stageTitleOf(active.stars)
    const petTitle = petTitleOf(active, species)
    rows.push(lineOf(centeredOf(asciiOf(`${stageTitle === '' ? '' : `${stageTitle} `}${petTitle}`), width), width))
    rows.push(
      lineOf(
        centeredOf(`${RARITY_LABELS[species.rarity]} | ${AFFINITY_LABELS[species.affinity]}`, width),
        width,
      ),
    )
    rows.push(lineOf(centeredOf(starsOf(active.stars, 'ascii'), width), width))
  } else {
    rows.push(lineOf(`${labelOf('Pet')}  -`, width))
  }

  rows.push(ruleOf(width))
  rows.push(
    lineOf(
      `${labelOf('Egg')}  [${barOf(save.progress / HATCH_COST, 10, 'ascii')}] ${save.progress}/${HATCH_COST}`,
      width,
    ),
  )
  rows.push(
    lineOf(
      `${labelOf('Found')}  ${commaOf(found)} / ${commaOf(total)} pets | ${commaOf(save.stats.hatches)} hatches`,
      width,
    ),
  )
  rows.push(
    lineOf(
      `${labelOf('Work')}  ${commaOf(save.stats.edits)} edits | ${commaOf(save.stats.testsGreen)} tests | ${commaOf(save.stats.commits)} commits`,
      width,
    ),
  )
  rows.push(frameOf(width, edge))

  return rows.join('\n')
}

/** One line to paste under a pull request or in a message. */
export function footerLine(save: Save, options: Options, repo: string | null = null): string {
  const active = activeOwned(save)
  const species = active === null ? null : speciesOf(active.speciesId)
  const { found, total } = completionOf(save)
  const mark = options.glyphs === 'ascii' ? '*' : '🧬'
  const stageTitle = active === null ? '' : stageTitleOf(active.stars)
  const familiar =
    active === null || species === null
      ? 'No pet yet'
      : `${stageTitle === '' ? '' : `${stageTitle} `}${
          options.glyphs === 'ascii' ? asciiOf(petNameOf(active, species)) : petNameOf(active, species)
        } ${starsOf(active.stars, options.glyphs)}`
  const repoName = asciiOf(repo?.trim() ?? '')
  const rank = rankOf(save.stats.hatches)
  const pieces = [
    `${mark} ${familiar}`,
    ...(repoName === '' ? [] : [repoName]),
    `${commaOf(found)}/${commaOf(total)} found`,
    `${commaOf(save.stats.edits)} edits | ${commaOf(save.stats.testsGreen)} tests`,
    `Lv. ${rank.level}`,
  ]

  return pieces.join(' | ')
}
