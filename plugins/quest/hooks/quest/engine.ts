import { classOf, itemOf, itemsOfSlot, itemsOfTier, ITEMS, FOES, SLOT_LABELS, TIER_GOLD, TIER_LABELS } from './catalog'
import { LOG_LIMIT, MAX_LEVEL } from './constants'
import { pickOf, rollOf } from './rng'
import type { Action, ActionKind, Item, Outcome, Perk, Save, Slot, Tier } from './types'

const SLOTS: readonly Slot[] = ['hand', 'armor', 'trinket', 'pet']

const COMBAT: ReadonlySet<ActionKind> = new Set<ActionKind>(['edit', 'delete', 'test-green', 'commit', 'bash'])

const REWARD: Record<ActionKind, { xp: number; gold: number; drop: number }> = {
  edit: { xp: 8, gold: 3, drop: 0.15 },
  delete: { xp: 25, gold: 8, drop: 0.4 },
  'test-green': { xp: 45, gold: 10, drop: 0.45 },
  'test-red': { xp: 0, gold: 0, drop: 0 },
  commit: { xp: 20, gold: 6, drop: 0.15 },
  bash: { xp: 1, gold: 0, drop: 0.05 },
  turn: { xp: 5, gold: 1, drop: 0 },
}

type Perks = { tests: number; drops: number; gold: number; damage: number; health: number; guard: number }

const BASE_WEIGHTS: Record<Tier, number> = { common: 65, rare: 25, epic: 8, legendary: 2 }
const TEST_WEIGHTS: Record<Tier, number> = { common: 45, rare: 33, epic: 17, legendary: 5 }
const DEEP_WEIGHTS: Record<Tier, number> = { common: 35, rare: 30, epic: 20, legendary: 15 }

export function xpToNext(level: number): number {
  if (level >= MAX_LEVEL) return 0

  return 60 + 40 * (level - 1)
}

export function equippedItems(save: Save): Item[] {
  const items: Item[] = []

  for (const slot of SLOTS) {
    const item = itemOf(save.equipped[slot])

    if (item !== null) items.push(item)
  }

  return items
}

export function perksOf(save: Save): Perks {
  const totals: Perks = { tests: 0, drops: 0, gold: 0, damage: 0, health: 0, guard: 0 }

  for (const item of equippedItems(save)) {
    const perk: Perk = item.perk

    if (perk.kind === 'tests') totals.tests += perk.amount
    else if (perk.kind === 'drops') totals.drops += perk.amount
    else if (perk.kind === 'gold') totals.gold += perk.amount
    else if (perk.kind === 'damage') totals.damage += perk.amount
    else if (perk.kind === 'health') totals.health += perk.amount
    else totals.guard += perk.amount
  }

  return totals
}

export function maxHpOf(save: Save): number {
  return 50 + 12 * (save.hero.level - 1) + perksOf(save).health
}

export function heroDamageOf(save: Save): number {
  return 12 + 2 * save.hero.level + perksOf(save).damage
}

function cloneOf(save: Save): Save {
  return JSON.parse(JSON.stringify(save)) as Save
}

function streakPercent(save: Save): number {
  return Math.min(25, Math.max(0, save.streak - 2) * 5)
}

function addXp(save: Save, amount: number): number {
  if (amount <= 0) return 0

  const before = maxHpOf(save)

  save.hero.xp += amount

  let gained = 0

  while (save.hero.level < MAX_LEVEL) {
    const need = xpToNext(save.hero.level)

    if (need <= 0 || save.hero.xp < need) break

    save.hero.xp -= need
    save.hero.level += 1
    gained += 1
  }

  if (save.hero.level >= MAX_LEVEL) save.hero.xp = 0

  if (gained > 0) {
    const growth = maxHpOf(save) - before
    save.hero.hp = Math.min(maxHpOf(save), save.hero.hp + growth + 12 * gained)
  }

  return gained
}

function note(save: Save, notes: string[], text: string, at: number): void {
  notes.push(text)
  save.log.unshift({ at, text })

  if (save.log.length > LOG_LIMIT) save.log.length = LOG_LIMIT
}

function heal(save: Save, amount: number): void {
  save.hero.hp = Math.min(maxHpOf(save), save.hero.hp + amount)
}

function spawnFoe(save: Save, action: Action): void {
  const foe = pickOf(FOES, action.seed + ':foe') ?? 'Gutter Slime'
  const maxHp = 30 + 8 * save.hero.level

  save.encounter = { foe, hp: maxHp, maxHp, round: 1 }
}

function fight(save: Save, action: Action, notes: string[]): void {
  if (save.hero.hp <= 0) save.hero.hp = maxHpOf(save)
  if (save.encounter === null) spawnFoe(save, action)

  const encounter = save.encounter

  if (encounter === null) return

  encounter.hp -= heroDamageOf(save)

  if (encounter.hp <= 0) {
    const xp = 5 + save.hero.level
    const gold = 4 + save.hero.level

    save.stats.foes += 1
    addXp(save, xp)
    save.hero.gold += gold
    note(save, notes, `Defeated ${encounter.foe} · +${xp} XP, +${gold} gold`, action.at)
    save.encounter = null

    return
  }

  encounter.round += 1
  save.hero.hp -= 3 + Math.floor(save.hero.level / 3)

  if (save.hero.hp <= 0) {
    save.stats.deaths += 1
    save.hero.hp = Math.ceil(maxHpOf(save) / 2)
    save.streak = 0
    save.encounter = null
    note(save, notes, 'Retreat! Half your health back, streak lost', action.at)
  }
}

function tierOf(weights: Record<Tier, number>, seed: string): Tier {
  const total = weights.common + weights.rare + weights.epic + weights.legendary
  let point = rollOf(seed) * total

  for (const tier of ['legendary', 'epic', 'rare'] as const) {
    if (point < weights[tier]) return tier
    point -= weights[tier]
  }

  return 'common'
}

function rollDrop(save: Save, action: Action, perks: Perks, notes: string[]): boolean {
  const chance = REWARD[action.kind].drop + perks.drops / 100

  if (chance <= 0 || rollOf(action.seed + ':drop') >= chance) return false

  const contextual = action.kind === 'delete' || (action.kind === 'commit' && action.isNight)
  const slot: Slot =
    action.kind === 'delete'
      ? 'hand'
      : action.kind === 'commit' && action.isNight
        ? 'armor'
        : (pickOf(SLOTS, action.seed + ':slot') ?? 'hand')
  const weights = contextual ? DEEP_WEIGHTS : action.kind === 'test-green' ? TEST_WEIGHTS : BASE_WEIGHTS
  const tier = tierOf(weights, action.seed + ':tier')
  const candidates = itemsOfTier(slot, tier)
  const item = pickOf(candidates.length > 0 ? candidates : itemsOfSlot(slot), action.seed + ':item')

  if (item === null) return false

  save.stats.rolls += 1
  save.stats.drops += 1

  if (save.inventory.some(entry => entry.itemId === item.id) || save.inventory.length >= 200) {
    const gold = TIER_GOLD[item.tier]

    save.hero.gold += gold
    note(save, notes, `Duplicate ${TIER_LABELS[item.tier]}: ${item.name} → ${gold} gold`, action.at)

    return false
  }

  save.inventory.push({ itemId: item.id, at: action.at, isNew: true })
  note(save, notes, `Found ${TIER_LABELS[item.tier]}: ${item.name}`, action.at)

  return item.tier === 'legendary'
}

export function applyAction(save: Save, action: Action): Outcome {
  const next = cloneOf(save)
  const perks = perksOf(next)
  const notes: string[] = []
  const reward = REWARD[action.kind]

  next.stats.actions += 1

  if (action.kind === 'test-green') {
    next.stats.testsGreen += 1
    next.streak += 1
  } else if (action.kind === 'test-red') {
    next.stats.testsRed += 1

    if (next.guard > 0) {
      next.guard -= 1
      note(next, notes, 'The Cowl absorbs a broken build', action.at)
    } else if (next.streak > 0) {
      next.streak = 0
    }
  } else if (action.kind === 'edit' || action.kind === 'delete') {
    next.stats.edits += 1
    next.stats.linesDeleted += action.lines
  } else if (action.kind === 'commit') {
    next.stats.commits += 1
  }

  let xp = reward.xp

  if (action.kind === 'test-green') {
    xp = Math.round(xp * (1 + (perks.tests + streakPercent(next)) / 100))
  }

  const gold = Math.round(reward.gold * (1 + perks.gold / 100))
  const levels = addXp(next, xp)

  next.hero.gold += gold

  if (action.kind === 'test-green') heal(next, Math.ceil(maxHpOf(next) / 5))

  if (COMBAT.has(action.kind)) fight(next, action, notes)

  const isLegendary = reward.drop > 0 ? rollDrop(next, action, perks, notes) : false

  if (levels > 0) {
    note(next, notes, `Level ${next.hero.level}! ${classOf(next)} grows`, action.at)
  }

  next.hero.hp = Math.min(next.hero.hp, maxHpOf(next))
  next.updatedAt = action.at

  return { save: next, notes, isLevelUp: levels > 0, isLegendary }
}

export type EquipResult = { save: Save; message: string }

/** Equips from inventory by id, name, or 1-based index (`#3`). `none` takes the slot off. */
export function equipItem(save: Save, slot: Slot, choice: string): EquipResult {
  const wanted = choice.trim().toLowerCase()

  if (wanted === 'none' || wanted === '-') {
    if (save.equipped[slot] === null) return { save, message: `${SLOT_LABELS[slot]} is already empty.` }

    const next = cloneOf(save)

    next.equipped[slot] = null
    next.hero.hp = Math.min(next.hero.hp, maxHpOf(next))

    return { save: next, message: `${SLOT_LABELS[slot]} unequipped.` }
  }

  const owned = save.inventory.map(entry => ({ entry, item: itemOf(entry.itemId) })).filter(entry => entry.item !== null)
  const inSlot = owned.filter(entry => entry.item?.slot === slot)
  const indexMatch = /^#(\d+)$/.exec(wanted)
  let chosen: Item | null = null

  if (indexMatch !== null) {
    const index = Number(indexMatch[1]) - 1
    const entry = inSlot[index]

    chosen = entry?.item ?? null
  }

  if (chosen === null) {
    chosen =
      inSlot.find(entry => entry.item?.id === wanted)?.item ??
      inSlot.find(entry => entry.item?.name.toLowerCase() === wanted)?.item ??
      inSlot.find(entry => entry.item?.name.toLowerCase().includes(wanted))?.item ??
      null
  }

  if (chosen === null) {
    return { save, message: `No ${SLOT_LABELS[slot].toLowerCase()} item matches "${choice.trim()}". Try /inv.` }
  }

  if (save.equipped[slot] === chosen.id) {
    return { save, message: `${chosen.name} is already equipped.` }
  }

  const next = cloneOf(save)

  next.equipped[slot] = chosen.id

  if (chosen.perk.kind === 'guard') next.guard = Math.max(next.guard, chosen.perk.amount)

  next.hero.hp = Math.min(next.hero.hp, maxHpOf(next))
  next.updatedAt = Date.now()

  return { save: next, message: `Equipped ${chosen.name} (${perkText(chosen.perk)}).` }
}

export function perkText(perk: Perk): string {
  if (perk.kind === 'tests') return `+${perk.amount}% test XP`
  if (perk.kind === 'drops') return `+${perk.amount}% drops`
  if (perk.kind === 'gold') return `+${perk.amount}% gold`
  if (perk.kind === 'damage') return `+${perk.amount} damage`
  if (perk.kind === 'health') return `+${perk.amount} max HP`

  return 'absorbs one broken build'
}

export function catalogSize(): number {
  return ITEMS.length
}
