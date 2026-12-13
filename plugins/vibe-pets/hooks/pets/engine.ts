import { AFFINITY_LABELS, RARITY_WEIGHTS, SPECIES, speciesByRarity, speciesOf } from './catalog'
import { closestTypeOf, typeCollectionsOf } from './collections'
import { HATCH_COST, LOG_LIMIT, MAX_STARS } from './constants'
import { keepsakeChosenOf, keepsakeOptionsOf, makeKeepsake } from './keepsake'
import { cleanNickname, petNameOf } from './names'
import { rankOf } from './rank'
import { pickOf, rollOf } from './rng'
import { stageOf } from './stage'
import type { Action, ActionKind, Hatch, Owned, Outcome, Rarity, Save, Species } from './types'

/** The whole economy: make, check, ship. Every ten points hatches one pet. */
const POINTS: Record<ActionKind, number> = {
  edit: 1,
  delete: 4,
  'test-green': 3,
  'test-red': 0,
  commit: 5,
  bash: 0,
}

export function pointsOf(kind: ActionKind): number {
  return POINTS[kind] ?? 0
}

function cloneOf(save: Save): Save {
  return JSON.parse(JSON.stringify(save)) as Save
}

function note(save: Save, notes: string[], text: string, at: number): void {
  notes.push(text)
  save.log.unshift({ at, text })

  if (save.log.length > LOG_LIMIT) save.log.length = LOG_LIMIT
}

function rarityOf(seed: string): Rarity {
  const total = RARITY_WEIGHTS.common + RARITY_WEIGHTS.uncommon + RARITY_WEIGHTS.rare + RARITY_WEIGHTS.anomaly
  let point = rollOf(`${seed}:rarity`) * total

  for (const rarity of ['anomaly', 'rare', 'uncommon'] as const) {
    if (point < RARITY_WEIGHTS[rarity]) return rarity
    point -= RARITY_WEIGHTS[rarity]
  }

  return 'common'
}

/** Roll a rarity, then a species inside it. Stable for a seed, so a replay is the same hatch. */
export function speciesForSeed(seed: string): Species {
  const rarity = rarityOf(seed)
  const pool = speciesByRarity(rarity)

  return pickOf(pool.length > 0 ? pool : SPECIES, `${seed}:species`) ?? (SPECIES[0] as Species)
}

/** A starter is always a common, so a new keeper meets the friendly end of the guide first. */
export function starterFor(seed: string): Species {
  return pickOf(speciesByRarity('common'), `starter:${seed}`) ?? (SPECIES[0] as Species)
}

/**
 * What an egg hatches. A creature already at three stars steps aside for an
 * unseen one of the same rarity, so a finished favourite never blocks the
 * guide. Everything else stays a plain seeded roll.
 */
export function hatchSpeciesFor(seed: string, roster: readonly Owned[]): Species {
  const rolled = speciesForSeed(seed)
  const isMaxed = roster.some(entry => entry.speciesId === rolled.id && entry.stars >= MAX_STARS)

  if (!isMaxed) return rolled

  const unseen = speciesByRarity(rolled.rarity).filter(
    species => !roster.some(entry => entry.speciesId === species.id),
  )

  return pickOf(unseen, `${seed}:unseen`) ?? rolled
}

export function activeOwned(save: Save): Owned | null {
  if (save.activeSpeciesId !== null) {
    const chosen = save.roster.find(entry => entry.speciesId === save.activeSpeciesId)

    if (chosen !== undefined) return chosen
  }

  return save.roster[0] ?? null
}

function hatchAt(save: Save, action: Action, notes: string[]): Hatch {
  const index = save.hatches
  const chosen = keepsakeChosenOf(save)

  // A choice that has become invalid (another session maxed it) is dropped
  // instead of silently steering every later hatch.
  if (save.keepsake !== undefined && save.keepsake !== null && save.keepsake.chosen !== null && chosen === null) {
    delete save.keepsake
  }

  const isKeepsake = chosen !== null
  const species = chosen ?? hatchSpeciesFor(`${action.seed}:hatch:${index}`, save.roster)
  const isAnomaly = species.rarity === 'anomaly'
  const existing = save.roster.find(entry => entry.speciesId === species.id)

  save.hatches += 1
  save.stats.hatches += 1

  const settle = (): void => {
    if (isKeepsake) delete save.keepsake

    const before = rankOf(index)
    const after = rankOf(save.hatches)

    if (after.name === before.name) return
    if (save.keepsake !== undefined && save.keepsake !== null) return

    const keepsake = makeKeepsake(save, action.at)

    if (keepsake === null) return

    save.keepsake = keepsake
    note(save, notes, 'Keepsake egg ready — pick one with /pets', action.at)
  }

  if (existing !== undefined) {
    const before = existing.stars

    existing.stars = Math.min(MAX_STARS, existing.stars + 1)
    existing.lastFoundAt = action.at
    save.stats.duplicates += 1
    save.activeSpeciesId = species.id

    const name = petNameOf(existing, species)
    const isEvolution = existing.stars > before
    const stage = stageOf(existing.stars)
    const label = isEvolution
      ? existing.stars >= MAX_STARS
        ? `${name} became radiant!`
        : `${name} grew up!`
      : `${name} is already radiant`

    note(save, notes, label, action.at)

    settle()

    return {
      species,
      name,
      isNew: false,
      stars: existing.stars,
      isAnomaly,
      isPrismatic: existing.stars >= MAX_STARS,
      stage,
      isEvolution,
      isKeepsake,
      completedType: null,
      label,
    }
  }

  save.roster.push({
    speciesId: species.id,
    stars: 1,
    genomeSeed: `${action.seed}:genome:${index}`,
    firstFoundAt: action.at,
    lastFoundAt: action.at,
  })
  save.activeSpeciesId = species.id

  const label = isKeepsake
    ? `Keepsake hatch: ${species.name}!`
    : isAnomaly
      ? `Mythic hatch: ${species.name}!`
      : `${species.name} hatched!`
  const completed = typeCollectionsOf(save).find(collection => collection.affinity === species.affinity)
  const completedType = completed?.complete === true ? species.affinity : null

  note(save, notes, label, action.at)

  if (completed !== undefined && completedType !== null) {
    note(save, notes, `${completed.label} collection complete!`, action.at)
  }

  settle()

  return {
    species,
    name: species.name,
    isNew: true,
    stars: 1,
    isAnomaly,
    isPrismatic: false,
    stage: 1,
    isEvolution: false,
    isKeepsake,
    completedType,
    label,
  }
}

export function applyAction(save: Save, action: Action): Outcome {
  const next = cloneOf(save)
  const notes: string[] = []
  const hatches: Hatch[] = []

  // A keepsake with no valid egg left is spent or stale; the next rank-up can
  // offer a fresh one.
  if (next.keepsake !== undefined && next.keepsake !== null && keepsakeOptionsOf(next).length === 0) {
    delete next.keepsake
  }

  next.stats.actions += 1

  if (action.kind === 'edit' || action.kind === 'delete') {
    next.stats.edits += 1
    next.stats.linesDeleted += action.lines

    if (action.kind === 'delete') note(next, notes, `Removed ${action.lines} lines (+4)`, action.at)
  } else if (action.kind === 'test-green') {
    next.stats.testsGreen += 1
    note(next, notes, 'Tests passed (+3)', action.at)
  } else if (action.kind === 'test-red') {
    // Remembered in the stats, not the deeds: a red run earns nothing and a
    // long TDD session should not bury the hatches in "Red tests (0)".
    next.stats.testsRed += 1
  } else if (action.kind === 'commit') {
    next.stats.commits += 1
    note(next, notes, 'Committed (+5)', action.at)
  }

  const points = pointsOf(action.kind)

  if (points > 0) {
    next.stats.points += points
    next.progress += points

    while (next.progress >= HATCH_COST) {
      next.progress -= HATCH_COST
      hatches.push(hatchAt(next, action, notes))
    }
  }

  next.updatedAt = action.at

  return { save: next, notes, hatches }
}

/**
 * Adds one repo-seeded starter if the guide is empty. A keeper with a roster is
 * left exactly as it is, so this is safe to call on every session start.
 */
export function ensureStarter(save: Save, seed: string, now: number): Save {
  if (save.roster.length > 0) return save

  const next = cloneOf(save)
  const species = starterFor(seed)

  next.roster.push({
    speciesId: species.id,
    stars: 1,
    genomeSeed: `starter:${seed}`,
    firstFoundAt: now,
    lastFoundAt: now,
  })
  next.activeSpeciesId = species.id
  note(next, [], `${species.name} joined you from this project`, now)
  next.updatedAt = now

  return next
}

/** Makes a species the one the band shows. Unknown species are ignored. */
export function setActive(save: Save, speciesId: string, now: number): Save {
  if (save.activeSpeciesId === speciesId) return save
  if (!save.roster.some(entry => entry.speciesId === speciesId)) return save

  const next = cloneOf(save)

  next.activeSpeciesId = speciesId
  next.updatedAt = now

  return next
}

/**
 * Names the active pet. An empty or blank name clears the nickname and lets
 * the species name show through again. The species itself never changes.
 */
export function renameActive(save: Save, nickname: string, now: number): Save {
  const active = activeOwned(save)
  const cleaned = cleanNickname(nickname)

  if (active === null) return save
  if ((active.nickname ?? '') === cleaned) return save

  const next = cloneOf(save)
  const entry = next.roster.find(candidate => candidate.speciesId === active.speciesId)

  if (entry === undefined) return save

  if (cleaned === '') delete entry.nickname
  else entry.nickname = cleaned

  // Two renames can land in the same millisecond; a clear still has to beat
  // the name it is replacing when two sessions merge.
  const at = Math.max(now, (entry.nicknameAt ?? 0) + 1)

  entry.nicknameAt = at
  next.updatedAt = Math.max(now, at)

  return next
}

export function completionOf(save: Save): { found: number; total: number } {
  return { found: save.roster.length, total: SPECIES.length }
}

/**
 * The one thing worth doing next, in the order a collection actually unfolds:
 * finish the guide, then take the closest pet to three stars. Null when there
 * is nothing left.
 */
export function goalOf(save: Save): string | null {
  const { found, total } = completionOf(save)

  if (save.keepsake !== undefined && save.keepsake !== null && keepsakeOptionsOf(save).length > 0) {
    if (save.keepsake.chosen === null) return 'Pick a keepsake egg'

    const chosen = keepsakeChosenOf(save)

    return chosen === null ? 'Pick a keepsake egg' : `Hatch the keepsake: ${AFFINITY_LABELS[chosen.affinity]}`
  }

  const closestType = closestTypeOf(save)

  if (closestType !== null) return `Find 1 more ${closestType.label} pet`
  if (found < total) return `Find ${total - found} more pets`

  const unfinished = save.roster
    .filter(entry => entry.stars < MAX_STARS)
    .sort((left, right) => right.stars - left.stars || left.speciesId.localeCompare(right.speciesId))
  const next = unfinished[0]

  if (next !== undefined) {
    const species = speciesOf(next.speciesId)

    return `Take ${species === null ? 'a pet' : petNameOf(next, species)} to three stars`
  }

  const rank = rankOf(save.stats.hatches)

  if (rank.nextName !== null && rank.toNext !== null) {
    return `Hatch ${rank.toNext} more for ${rank.nextName}`
  }

  return null
}
