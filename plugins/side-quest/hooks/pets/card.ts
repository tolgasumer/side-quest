import { abilityOf, boonOf, charmAbilitiesOf } from './abilities'
import { bossDisplayNameOf, bossGlyph, cycleOf } from './boss'
import { chanceText, charmEffectText, oneInText, styleLabelOf } from './loot'
import { powerOf } from './engine'
import { PET_STAGE, evolutionMarkOf, petNameOf, petTitleOf, stageOf } from './pet'
import { CARD_WIDTH } from './constants'
import { barOf, commaOf, fit } from './text'
import type { Charm, PetSave } from './types'
import type { Options } from './settings'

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

  const badge = `[${charm.rarity.toUpperCase()}${charm.tier > 1 ? ` C${charm.tier}` : ''}]`
  const abilityRows = charmAbilitiesOf(charm).map(id => {
    const ability = abilityOf(id)

    return lineOf(`         ${asciiOf(`${ability.name}: ${ability.rule}`)}`, width)
  })
  const boon = charm.boon === null ? null : boonOf(charm.boon)
  const boonRows = boon === null ? [] : [lineOf(`         ${asciiOf(`${boon.name}: ${boon.rule}`)}`, width)]
  const effect = `${styleLabelOf(charm.style)} symbol · ${charmEffectText(charm, false)}`
  const rows = [
    lineOf(`${labelOf('Charm')}  ${badge} ${asciiOf(charm.name)}`, width),
    ...abilityRows,
    ...boonRows,
    lineOf(`         ${asciiOf(effect)}`, width),
  ]

  if (charm.luck > 0) {
    rows.push(lineOf(`         +${Math.round(charm.luck * 100)}% hit chance`, width))
  }

  if (charm.dropChance > 0) {
    rows.push(lineOf(asciiOf(`         rarity ${chanceText(charm.dropChance)} · ${oneInText(charm.dropChance)} drops`), width))
  }

  return rows
}

/** A shareable pet card, plain ASCII so it pastes anywhere. */
export function cardText(save: PetSave, options: Options, repo: string | null = null): string {
  const width = CARD_WIDTH
  const pet = save.pet
  const rows: string[] = [
    frameOf(width),
    lineOf(centeredOf('SIDE QUEST', width), width),
    frameOf(width),
    lineOf(`${labelOf('Owner')}  ${asciiOf(options.keeperName)}`, width),
  ]

  const repoName = asciiOf(repo?.trim() ?? '')

  if (repoName !== '') rows.push(lineOf(`${labelOf('Project')}  ${repoName}`, width))

  const aura = PET_STAGE[stageOf(pet.level)].aura
  const stars = evolutionMarkOf(pet.evolutions, true)
  const marks = `${aura}${stars}`
  const cycle = cycleOf(save.boss.depth)
  const bossRank = save.boss.champion ? ' champion' : save.boss.elite ? ' elite' : ''
  const bossLine = `${commaOf(save.boss.depth)}${bossRank} · ${bossGlyph(save.boss.name, true)} ${asciiOf(bossDisplayNameOf(save.boss.depth))}${cycle > 1 ? ` · cycle ${cycle}` : ''}`

  rows.push(lineOf(`${labelOf('Pet')}  ${asciiOf(petTitleOf(pet))}${marks === '' ? '' : ` ${marks}`}`, width))
  rows.push(lineOf(`${labelOf('Level')}  ${commaOf(pet.level)}`, width))
  if (pet.evolutions > 0) {
    rows.push(lineOf(`${labelOf('Evolve')}  ${commaOf(pet.evolutions)} · saved +${commaOf(pet.evolvedPower)} power`, width))
  }
  if (pet.keepsakes > 0) {
    rows.push(lineOf(`${labelOf('Fused')}  +${commaOf(pet.keepsakes)} power`, width))
  }
  rows.push(lineOf(`${labelOf('Power')}  ${commaOf(powerOf(save))}`, width))
  rows.push(lineOf(`${labelOf('Boss')}  ${bossLine}`, width))

  const record = save.record
  if (record.wins > 0 || record.escapes > 0 || record.champions > 0 || record.mythics > 0) {
    const parts = [`${commaOf(record.wins)} wins`]

    if (record.bestStreak >= 2) parts.push(`best streak ${commaOf(record.bestStreak)}`)
    if (record.champions > 0) parts.push(`${commaOf(record.champions)} champ${record.champions === 1 ? '' : 's'}`)
    if (record.mythics > 0) parts.push(`${commaOf(record.mythics)} mythic${record.mythics === 1 ? '' : 's'}`)
    rows.push(lineOf(`${labelOf('Record')}  ${parts.join(' · ')}`, width))
  }

  rows.push(...charmLines(save.charm, width))
  rows.push(lineOf(`${labelOf('XP')}  ${barOf(pet.xp / pet.threshold, 10, true)} ${commaOf(pet.xp)} / ${commaOf(pet.threshold)}`, width))
  rows.push(ruleOf(width))
  rows.push(lineOf('  one pet · one charm · three reels', width))
  rows.push(frameOf(width))

  return rows.join('\n')
}

/** One line for a pull request or a message. */
export function footerLine(save: PetSave, options: Options, repo: string | null = null): string {
  const pet = save.pet
  const pieces = [
    `* ${petNameOf(pet)} Lv.${pet.level} P${powerOf(save)}`,
    ...(repo === null || repo.trim() === '' ? [] : [asciiOf(repo.trim())]),
    `Boss ${save.boss.depth}`,
    `${pet.xp}/${pet.threshold} XP`,
    ...(pet.evolutions > 0 ? [`Evolve ${pet.evolutions}`] : []),
  ]

  return pieces.join(' | ')
}
