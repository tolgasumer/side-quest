import { SLOT_LABELS, classOf, itemOf } from './catalog'
import { maxHpOf, perkText, xpToNext } from './engine'
import type { Options } from './settings'
import { barOf, cellsOf, clip, commaOf, fit, glyphOf } from './text'
import type { Save, Slot } from './types'

const SLOT_ORDER: readonly Slot[] = ['hand', 'armor', 'trinket', 'pet']

const CARD_WIDTH = 42

function lineOf(text: string, width: number): string {
  return `| ${fit(text, width - 4)} |`
}

function ruleOf(width: number): string {
  return `+${'-'.repeat(width - 2)}+`
}

/** A shareable card, plain ASCII so it pastes into a chat window without breaking. */
export function cardText(save: Save, options: Options): string {
  const width = CARD_WIDTH
  const level = save.hero.level
  const need = xpToNext(level)
  const maxHp = maxHpOf(save)
  const isAscii = options.glyphs === 'ascii'
  const rows: string[] = [ruleOf(width), lineOf('CLAUDE QUEST', width), ruleOf(width)]

  rows.push(lineOf(`${save.hero.name} · Lv.${level} ${classOf(save)}`, width))
  rows.push(lineOf(`XP ${barOf(need === 0 ? 1 : save.hero.xp / need, 10, options.glyphs)} ${need === 0 ? 'MAX' : `${save.hero.xp}/${need}`}`, width))
  rows.push(
    lineOf(`HP ${barOf(maxHp === 0 ? 0 : save.hero.hp / maxHp, 10, options.glyphs)} ${save.hero.hp}/${maxHp}`, width),
  )
  rows.push(lineOf(`${isAscii ? 'g' : '◆'} ${commaOf(save.hero.gold)} gold · ${commaOf(save.stats.foes)} foes felled`, width))
  rows.push(ruleOf(width))

  for (const slot of SLOT_ORDER) {
    const item = itemOf(save.equipped[slot])

    rows.push(
      item === null
        ? lineOf(`${fit(SLOT_LABELS[slot], 10)} -`, width)
        : lineOf(`${fit(SLOT_LABELS[slot], 10)} ${glyphOf(item, options.glyphs)} ${item.name} (${perkText(item.perk)})`, width),
    )
  }

  rows.push(ruleOf(width))
  rows.push(
    lineOf(
      `${commaOf(save.stats.edits)} edits · ${commaOf(save.stats.testsGreen)} green · ${commaOf(save.stats.testsRed)} red`,
      width,
    ),
  )
  rows.push(lineOf(`best streak ${commaOf(save.streak)} · ${commaOf(save.stats.commits)} commits`, width))
  rows.push(ruleOf(width))

  return rows.join('\n')
}

/**
 * One line to paste at the bottom of a pull request or a message. Up to three
 * parts, the gear last, so a narrow view keeps the numbers.
 */
export function footerLine(save: Save, options: Options): string {
  const isAscii = options.glyphs === 'ascii'
  const level = save.hero.level
  const gear = SLOT_ORDER.map(slot => itemOf(save.equipped[slot]))
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .slice(0, 3)
    .map(item => glyphOf(item, options.glyphs))
    .join(' ')

  const parts = [
    `${isAscii ? '*' : '⚔'} ${save.hero.name} · Lv.${level} ${classOf(save)}`,
    `${commaOf(save.stats.foes)} foes · ${commaOf(save.stats.testsGreen)} green runs`,
  ]

  if (gear !== '') parts.push(gear)

  return parts.join(' · ')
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
