import { abilityOf, boonOf } from './abilities'
import { chanceText, charmEffectText, oneInText, styleLabelOf } from './loot'
import { fit } from './text'
import type { CharmAbilityId, CharmBoonId, CharmStyle } from './types'

export type CharmLike = {
  name: string
  style: CharmStyle
  ability: CharmAbilityId
  secondAbility: CharmAbilityId | null
  boon: CharmBoonId | null
  rarity: string
  tier: number
  power: number
  xp: number
  luck: number
  dropChance: number
}

/**
 * A small framed charm block. Works in the pane, the OpenCode TUI and any
 * monospaced surface; the caller decides what color the block is drawn in.
 */
export function charmTrophyText(charm: CharmLike | null, width: number, ascii = false): string {
  const size = Math.max(24, Math.min(56, Math.floor(width)))
  const inner = size - 4
  const h = ascii ? '-' : '─'
  const v = ascii ? '|' : '│'
  const tl = ascii ? '+' : '╭'
  const tr = ascii ? '+' : '╮'
  const bl = ascii ? '+' : '╰'
  const br = ascii ? '+' : '╯'
  const bullet = ascii ? '*' : '◆'
  const top = `${tl}${h.repeat(size - 2)}${tr}`
  const bottom = `${bl}${h.repeat(size - 2)}${br}`
  const line = (text: string): string => `${v} ${fit(text, inner)} ${v}`

  if (charm === null) {
    return [top, line('EMPTY CHARM SLOT'), line('Defeat a boss to find one.'), bottom].join('\n')
  }

  const tier = charm.tier > 1 ? ` · TIER ${charm.tier}` : ''
  const label = `${bullet} ${charm.rarity.toUpperCase()}${tier} · ${styleLabelOf(charm.style).toUpperCase()} SYMBOL`
  const ability = abilityOf(charm.ability)
  const second = charm.secondAbility === null ? null : abilityOf(charm.secondAbility)
  const boon = charm.boon === null ? null : boonOf(charm.boon)
  const effect = charmEffectText(charm)
  const odds = charm.dropChance > 0
    ? `${chanceText(charm.dropChance)} · ${oneInText(charm.dropChance)} drops`
    : ''

  return [
    top,
    line(label),
    line(charm.name),
    line(`${ability.name}: ${ability.rule}`),
    ...(second === null ? [] : [line(`${second.name}: ${second.rule}`)]),
    ...(boon === null ? [] : [line(`${boon.name}: ${boon.rule}`)]),
    ...(effect === '' ? [] : [line(effect)]),
    ...(odds === '' ? [] : [line(odds)]),
    bottom,
  ].join('\n')
}
