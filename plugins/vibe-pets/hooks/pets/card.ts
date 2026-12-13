import { AFFINITY_LABELS, RARITY_LABELS, speciesOf } from './catalog'
import { HATCH_COST, MAX_STARS } from './constants'
import { activeOwned, completionOf } from './engine'
import { titledName } from './names'
import type { Options } from './settings'
import { spriteStamp } from './sprite'
import { barOf, commaOf, fit, starsOf } from './text'
import type { Save } from './types'

const CARD_WIDTH = 48
const PORTRAIT_COLUMNS = 16

function lineOf(text: string, width: number): string {
  return `| ${fit(text, width - 4).replaceAll('…', '~')} |`
}

function ruleOf(width: number): string {
  return `+${'-'.repeat(width - 2)}+`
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
  const rows: string[] = [ruleOf(width), lineOf('VIBE PETS - FIELD CARD', width), ruleOf(width)]

  rows.push(lineOf(`Keeper    ${asciiOf(options.keeperName)}`, width))

  const repoName = asciiOf(repo?.trim() ?? '')

  if (repoName !== '') rows.push(lineOf(`Repo      ${repoName}`, width))

  rows.push(ruleOf(width))

  if (active !== null && species !== null) {
    const indent = ' '.repeat(Math.max(0, Math.floor((width - 4 - PORTRAIT_COLUMNS) / 2)))

    for (const line of spriteStamp(species)) rows.push(lineOf(`${indent}${line}`, width))

    rows.push(lineOf('', width))
    rows.push(lineOf(`  ${titledName(species.name, active.genomeSeed)}`, width))

    const prismatic = active.stars >= MAX_STARS ? ' | prismatic' : ''

    rows.push(
      lineOf(
        `  ${RARITY_LABELS[species.rarity]} | ${AFFINITY_LABELS[species.affinity]}${prismatic} | ${starsOf(active.stars, 'ascii')}`,
        width,
      ),
    )
  } else {
    rows.push(lineOf('Familiar  -', width))
  }

  rows.push(ruleOf(width))
  rows.push(lineOf(`Egg       ${barOf(save.progress / HATCH_COST, 10, 'ascii')} ${save.progress}/${HATCH_COST}`, width))
  rows.push(lineOf(`Found     ${commaOf(found)} / ${commaOf(total)} species | ${commaOf(save.stats.hatches)} hatches`, width))
  rows.push(
    lineOf(
      `Work      ${commaOf(save.stats.edits)} edits | ${commaOf(save.stats.testsGreen)} green | ${commaOf(save.stats.commits)} commits`,
      width,
    ),
  )
  rows.push(ruleOf(width))

  return rows.join('\n')
}

/** One line to paste under a pull request or in a message. */
export function footerLine(save: Save, options: Options, repo: string | null = null): string {
  const active = activeOwned(save)
  const species = active === null ? null : speciesOf(active.speciesId)
  const { found, total } = completionOf(save)
  const mark = options.glyphs === 'ascii' ? '*' : '🧬'
  const familiar =
    active === null || species === null
      ? 'No pet yet'
      : `${species.name} ${starsOf(active.stars, options.glyphs)}`
  const repoName = asciiOf(repo?.trim() ?? '')
  const pieces = [
    `${mark} ${familiar}`,
    ...(repoName === '' ? [] : [repoName]),
    `${commaOf(found)}/${commaOf(total)} found`,
    `${commaOf(save.stats.edits)} edits | ${commaOf(save.stats.testsGreen)} green`,
  ]

  return pieces.join(' | ')
}
