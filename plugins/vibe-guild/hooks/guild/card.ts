import type { Charm, GuildSave } from './types'
import { CLASS_REEL_RULES } from './classes'
import { heroPowerOf } from './engine'
import { chanceText, charmEffectText, oneInText } from './loot'
import type { Options } from './settings'
import { CARD_WIDTH } from './constants'
import { commaOf, fit } from './text'

const LABEL_WIDTH = 8

function lineOf(text: string, width: number): string {
  return `| ${fit(text, width - 4).replaceAll('…', '~')} |`
}

function ruleOf(width: number): string {
  return `+${'-'.repeat(width - 2)}+`
}

function frameOf(width: number): string {
  return `+${'='.repeat(width - 2)}+`
}

function centeredOf(text: string, width: number): string {
  const room = width - 4
  const pad = Math.max(0, Math.floor((room - text.length) / 2))

  return `${' '.repeat(pad)}${text}`
}

function labelOf(text: string): string {
  return fit(text.toUpperCase(), LABEL_WIDTH)
}

function asciiOf(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/·/g, '-')
    .replace(/[^\x20-\x7e]/gu, '?')
}

/** The repository a session runs in, from its working directory. */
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

function charmLines(charm: Charm | null, width: number): string[] {
  if (charm === null) return [lineOf(`${labelOf('Charm')}  none`, width)]

  const effect = `${charm.rarity} · ${charm.className} · ${charmEffectText(charm, false)}`
  const rows = [
    lineOf(`${labelOf('Charm')}  ${asciiOf(charm.name)}`, width),
    lineOf(`         ${asciiOf(effect)}`, width),
  ]

  if ((charm.luck ?? 0) > 0) {
    rows.push(lineOf(`         +${Math.round(charm.luck * 100)}% reel odds`, width))
  }

  if (charm.dropChance > 0) {
    rows.push(lineOf(asciiOf(`         rarity ${chanceText(charm.dropChance)} · ${oneInText(charm.dropChance)} drops`), width))
  }

  return rows
}

/** A shareable guild card, plain ASCII so it pastes anywhere. */
export function cardText(save: GuildSave, options: Options, repo: string | null = null): string {
  const width = CARD_WIDTH
  const hero = save.hero
  const rows: string[] = [
    frameOf(width),
    lineOf(centeredOf('VIBE GUILD', width), width),
    frameOf(width),
    lineOf(`${labelOf('Keeper')}  ${asciiOf(options.keeperName)}`, width),
  ]

  const repoName = asciiOf(repo?.trim() ?? '')

  if (repoName !== '') rows.push(lineOf(`${labelOf('Project')}  ${repoName}`, width))

  rows.push(lineOf(`${labelOf('Class')}  ${hero.className}`, width))
  rows.push(lineOf(`${labelOf('Rule')}  ${CLASS_REEL_RULES[hero.className]}`, width))
  rows.push(lineOf(`${labelOf('Level')}  ${commaOf(hero.level)}`, width))
  rows.push(lineOf(`${labelOf('Power')}  ${commaOf(heroPowerOf(save))}`, width))
  rows.push(...charmLines(hero.charm, width))
  rows.push(lineOf(`${labelOf('Record')}  ${commaOf(hero.wins)}W / ${commaOf(hero.losses)}L`, width))
  rows.push(lineOf(`${labelOf('XP')}  ${commaOf(hero.xp)} / ${commaOf(hero.threshold)}`, width))
  rows.push(ruleOf(width))
  rows.push(frameOf(width))

  return rows.join('\n')
}

/** One line for a pull request or a message. */
export function footerLine(save: GuildSave, options: Options, repo: string | null = null): string {
  const hero = save.hero
  const pieces = [
    `* ${hero.className} Lv.${hero.level} P${heroPowerOf(save)}`,
    ...(repo === null || repo.trim() === '' ? [] : [asciiOf(repo.trim())]),
    `${hero.wins}W/${hero.losses}L`,
    `${hero.xp}/${hero.threshold} XP`,
  ]

  return pieces.join(' | ')
}
