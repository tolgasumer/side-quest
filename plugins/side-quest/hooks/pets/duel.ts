import { abilityIdOf, boonIdOf, charmAbilitiesOf } from './abilities'
import { strikeOf } from './battle'
import { bossOf, cycleOf, themedBossNameOf } from './boss'
import { DUEL_BASE } from './constants'
import { powerOf } from './engine'
import { styleOf } from './loot'
import { PET_LOOK, cleanPetName, petNameOf, speciesOf, stageOf, type PetStage } from './pet'
import { decodePostcard } from './postcard'
import { hashOf } from './rng'
import type {
  Charm,
  CharmAbilityId,
  CharmBoonId,
  CharmStyle,
  Pet,
  PetSave,
  PetSpecies,
  Rarity,
} from './types'

export const DUEL_TURNS = 8
export const DUEL_SCHEMA = 1

export type DuelCharm = {
  name: string
  style: CharmStyle
  ability: CharmAbilityId
  secondAbility: CharmAbilityId | null
  boon: CharmBoonId | null
  rarity: Rarity
  tier: number
  luck: number
}

export type DuelPet = {
  name: string
  species: PetSpecies
  /** The form when the code was made; old codes leave it out. */
  stage?: PetStage
  evolutions: number
  /** Total power, including the equipped charm. */
  power: number
  /** The boss number at the moment the code was made. */
  depth: number
  charm: DuelCharm | null
}

export type DuelMatch = {
  v: typeof DUEL_SCHEMA
  a: DuelPet
  b: DuelPet
  seed: string
}

export type DuelStrike = {
  damage: number
  reels: [boolean, boolean, boolean]
  style: CharmStyle | null
  note: string | null
}

export type DuelTurn = {
  turn: number
  seed: string
  a: DuelStrike
  b: DuelStrike
  hpA: number
  hpB: number
  totalA: number
  totalB: number
}

export type DuelWinner = 'a' | 'b' | 'draw'
export type DuelReason = 'kill' | 'damage' | 'draw'

export type DuelResult = {
  match: DuelMatch
  boss: { name: string; depth: number; maxHp: number; elite: boolean; champion: boolean; cycle: number }
  turns: DuelTurn[]
  totalA: number
  totalB: number
  hpA: number
  hpB: number
  winner: DuelWinner
  reason: DuelReason
}

type WireCharm = {
  n: string
  s: string
  a: string
  a2?: string
  bo?: string
  r: string
  t: number
  l: number
}

type WirePet = {
  n: string
  sp: string
  st?: string
  ev: number
  pw: number
  dp: number
  ch?: WireCharm
}

type WireMatch = {
  v: number
  a: WirePet
  b: WirePet
  s: string
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'
const RARITIES: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic']
const STAGES: readonly PetStage[] = ['baby', 'young', 'adult', 'elder']
const MAX_TEXT = 64

function cleanText(value: unknown, max = MAX_TEXT): string {
  if (typeof value !== 'string') return ''

  return [...value.replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, max).join('')
}

function whole(value: unknown, fallback: number, min: number, max: number): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? Math.floor(value) : fallback

  return Math.min(max, Math.max(min, number))
}

function fraction(value: unknown, fallback: number, min: number, max: number, digits = 2): number {
  const number = typeof value === 'number' && Number.isFinite(value) ? value : fallback
  const safe = Math.min(max, Math.max(min, number))
  const factor = 10 ** digits

  return Math.round(safe * factor) / factor
}

function utf8Bytes(text: string): number[] {
  const bytes: number[] = []

  for (const glyph of text) {
    const code = glyph.codePointAt(0) ?? 0

    if (code <= 0x7f) {
      bytes.push(code)
    } else if (code <= 0x7ff) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f))
    } else if (code <= 0xffff) {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f))
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      )
    }
  }

  return bytes
}

function utf8Text(bytes: number[]): string | null {
  let text = ''

  for (let index = 0; index < bytes.length; ) {
    const first = bytes[index] ?? 0

    if (first < 0x80) {
      text += String.fromCharCode(first)
      index += 1
      continue
    }

    let size = 0
    let minimum = 0
    let code = 0

    if (first >= 0xc2 && first <= 0xdf) {
      size = 2
      minimum = 0x80
      code = first & 0x1f
    } else if (first >= 0xe0 && first <= 0xef) {
      size = 3
      minimum = 0x800
      code = first & 0x0f
    } else if (first >= 0xf0 && first <= 0xf4) {
      size = 4
      minimum = 0x10000
      code = first & 0x07
    } else {
      return null
    }

    if (index + size > bytes.length) return null

    for (let offset = 1; offset < size; offset += 1) {
      const next = bytes[index + offset] ?? 0

      if ((next & 0xc0) !== 0x80) return null

      code = (code << 6) | (next & 0x3f)
    }

    if (code < minimum || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return null

    text += String.fromCodePoint(code)
    index += size
  }

  return text
}

function base64UrlOf(bytes: number[]): string {
  let text = ''

  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index] ?? 0
    const second = bytes[index + 1]
    const third = bytes[index + 2]

    text += ALPHABET[first >> 2]
    text += ALPHABET[((first & 0x03) << 4) | ((second ?? 0) >> 4)]

    if (second === undefined) break

    text += ALPHABET[((second & 0x0f) << 2) | ((third ?? 0) >> 6)]

    if (third === undefined) break

    text += ALPHABET[third & 0x3f]
  }

  return text
}

function bytesOfBase64Url(code: string): number[] | null {
  const bytes: number[] = []
  let buffer = 0
  let bits = 0

  for (const glyph of code) {
    const value = ALPHABET.indexOf(glyph)

    if (value < 0) return null

    buffer = (buffer << 6) | value
    bits += 6

    if (bits >= 8) {
      bits -= 8
      bytes.push((buffer >> bits) & 0xff)
    }
  }

  return bytes
}

function encodeJson(value: unknown): string {
  return base64UrlOf(utf8Bytes(JSON.stringify(value)))
}

const MAX_CODE_LENGTH = 16384

function decodeJson(code: string): Record<string, unknown> | null {
  const trimmed = code.trim()

  if (trimmed === '' || trimmed.length > MAX_CODE_LENGTH) return null

  const bytes = bytesOfBase64Url(trimmed)

  if (bytes === null || bytes.length === 0) return null

  let text: string | null

  try {
    text = utf8Text(bytes)
  } catch {
    return null
  }

  if (text === null) return null

  try {
    const raw = JSON.parse(text) as unknown

    return typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : null
  } catch {
    return null
  }
}

function wireCharmOf(charm: DuelCharm): WireCharm {
  return {
    n: charm.name,
    s: charm.style,
    a: charm.ability,
    ...(charm.secondAbility === null ? {} : { a2: charm.secondAbility }),
    ...(charm.boon === null ? {} : { bo: charm.boon }),
    r: charm.rarity,
    t: charm.tier,
    l: charm.luck,
  }
}

function wirePetOf(pet: DuelPet): WirePet {
  return {
    n: pet.name,
    sp: pet.species,
    ...(pet.stage === undefined ? {} : { st: pet.stage }),
    ev: pet.evolutions,
    pw: pet.power,
    dp: pet.depth,
    ...(pet.charm === null ? {} : { ch: wireCharmOf(pet.charm) }),
  }
}

function duelCharmOfWire(raw: unknown): DuelCharm | null {
  if (typeof raw !== 'object' || raw === null) return null

  const source = raw as Record<string, unknown>
  const style = styleOf(source.s)
  const ability = abilityIdOf(source.a)

  if (style === null || ability === null) return null

  const second = abilityIdOf(source.a2)
  const boon = boonIdOf(source.bo)
  const rarity = typeof source.r === 'string' && (RARITIES as readonly string[]).includes(source.r)
    ? (source.r as Rarity)
    : 'common'

  return {
    name: cleanText(source.n) || 'Charm',
    style,
    ability,
    secondAbility: second !== null && second !== ability ? second : null,
    boon,
    rarity,
    tier: whole(source.t, 1, 1, 1_000_000),
    luck: fraction(source.l, 0, 0, 0.25),
  }
}

function duelPetOfWire(raw: unknown): DuelPet | null {
  if (typeof raw !== 'object' || raw === null) return null

  const source = raw as Record<string, unknown>
  const species = speciesOf(source.sp)

  if (species === null) return null

  const stage = typeof source.st === 'string' && (STAGES as readonly string[]).includes(source.st)
    ? (source.st as PetStage)
    : undefined

  return {
    name: cleanPetName(source.n) || PET_LOOK[species].label,
    species,
    ...(stage === undefined ? {} : { stage }),
    evolutions: whole(source.ev, 0, 0, 1_000_000),
    power: whole(source.pw, 1, 1, 1_000_000_000_000),
    depth: whole(source.dp, 1, 1, 1_000_000),
    charm: duelCharmOfWire(source.ch),
  }
}

export function duelPetOf(save: PetSave): DuelPet {
  const charm = save.charm

  return {
    name: petNameOf(save.pet),
    species: save.pet.species,
    stage: stageOf(save.pet.level),
    evolutions: save.pet.evolutions,
    power: powerOf(save),
    depth: save.boss.depth,
    charm: charm === null
      ? null
      : {
          name: cleanText(charm.name) || 'Charm',
          style: charm.style,
          ability: charm.ability,
          secondAbility: charm.secondAbility,
          boon: charm.boon,
          rarity: charm.rarity,
          tier: charm.tier,
          luck: charm.luck,
        },
  }
}

export function encodeDuel(pet: DuelPet): string {
  return encodeJson({ v: DUEL_SCHEMA, pet: wirePetOf(pet) })
}

export function decodeDuel(code: string): DuelPet | null {
  const raw = decodeJson(code)

  if (raw === null || raw.v !== DUEL_SCHEMA) return null

  return duelPetOfWire(raw.pet)
}

export function encodeDuelMatch(match: DuelMatch): string {
  const wire: WireMatch = {
    v: match.v,
    a: wirePetOf(match.a),
    b: wirePetOf(match.b),
    s: match.seed,
  }

  return encodeJson(wire)
}

export function decodeDuelMatch(code: string): DuelMatch | null {
  const raw = decodeJson(code)

  if (raw === null || raw.v !== DUEL_SCHEMA) return null

  const a = duelPetOfWire(raw.a)
  const b = duelPetOfWire(raw.b)
  const seed = cleanText(raw.s, 80)

  if (a === null || b === null || seed === '') return null

  return { v: DUEL_SCHEMA, a, b, seed }
}

export function duelUrlOf(code: string, base: string = DUEL_BASE): string {
  return `${base}?d=${code}`
}

export function duelCodeOf(save: PetSave): string {
  return encodeDuel(duelPetOf(save))
}

function petForStrike(pet: DuelPet): Pet {
  return {
    species: pet.species,
    name: pet.name,
    level: 1,
    xp: 0,
    threshold: 10,
    power: pet.power,
    // Snapshot power already includes Evolve stars; do not apply them twice.
    evolutions: 0,
    evolvedPower: 0,
    keepsakes: 0,
  }
}

function charmForStrike(charm: DuelCharm | null): Charm | null {
  if (charm === null) return null

  return {
    id: 'duel',
    name: charm.name,
    style: charm.style,
    ability: charm.ability,
    secondAbility: charm.secondAbility,
    boon: charm.boon,
    rarity: charm.rarity,
    tier: charm.tier,
    power: 0,
    xp: 0,
    luck: charm.luck,
    dropChance: 0,
  }
}

export type DuelBoss = {
  name: string
  depth: number
  maxHp: number
  elite: boolean
  champion: boolean
  cycle: number
}

/** Both pets fight the same boss at the middle of their two boss numbers. */
export function duelBossOf(a: DuelPet, b: DuelPet): DuelBoss {
  const depth = Math.max(1, Math.round((a.depth + b.depth) / 2))
  const boss = bossOf(depth)
  const cycle = cycleOf(boss.depth)

  return {
    name: themedBossNameOf(boss.name, cycle),
    depth: boss.depth,
    maxHp: boss.maxHp,
    elite: boss.elite,
    champion: boss.champion,
    cycle,
  }
}

function strikeView(strike: ReturnType<typeof strikeOf>): DuelStrike {
  return {
    damage: strike.damage,
    reels: [...strike.reels] as [boolean, boolean, boolean],
    style: strike.style,
    note: strike.note,
  }
}

/**
 * Both pets get the same 8 roll seeds and a fresh copy of the same boss.
 * First to beat the boss wins. If both beat it on the same turn, or neither
 * beats it after 8 turns, more total damage wins. Equal totals are a draw.
 */
export function simulateDuel(match: DuelMatch): DuelResult {
  const boss = duelBossOf(match.a, match.b)
  const petA = petForStrike(match.a)
  const petB = petForStrike(match.b)
  const charmA = charmForStrike(match.a.charm)
  const charmB = charmForStrike(match.b.charm)
  const turns: DuelTurn[] = []
  let hpA = boss.maxHp
  let hpB = boss.maxHp
  let totalA = 0
  let totalB = 0
  let winner: DuelWinner | null = null
  let reason: DuelReason = 'draw'

  for (let index = 0; index < DUEL_TURNS; index += 1) {
    const seed = `${match.seed}:duel:${index}`
    const a = strikeOf(petA, charmA, seed)
    const b = strikeOf(petB, charmB, seed)

    totalA += a.damage
    totalB += b.damage
    hpA = Math.max(0, hpA - a.damage)
    hpB = Math.max(0, hpB - b.damage)
    turns.push({
      turn: index + 1,
      seed,
      a: strikeView(a),
      b: strikeView(b),
      hpA,
      hpB,
      totalA,
      totalB,
    })

    const killedA = hpA === 0
    const killedB = hpB === 0

    if (killedA || killedB) {
      if (killedA && killedB) {
        if (totalA > totalB) {
          winner = 'a'
          reason = 'kill'
        } else if (totalB > totalA) {
          winner = 'b'
          reason = 'kill'
        } else {
          winner = 'draw'
          reason = 'draw'
        }
      } else {
        winner = killedA ? 'a' : 'b'
        reason = 'kill'
      }

      break
    }
  }

  if (winner === null) {
    if (totalA > totalB) {
      winner = 'a'
      reason = 'damage'
    } else if (totalB > totalA) {
      winner = 'b'
      reason = 'damage'
    } else {
      winner = 'draw'
      reason = 'draw'
    }
  }

  return {
    match,
    boss,
    turns,
    totalA,
    totalB,
    hpA,
    hpB,
    winner,
    reason,
  }
}

export function duelHeadlineOf(result: DuelResult): string {
  if (result.winner === 'draw') return 'Draw!'

  return `${result.winner === 'a' ? result.match.a.name : result.match.b.name} wins!`
}

export function duelResultText(result: DuelResult): string {
  const { match, boss } = result
  const turns = result.turns.length
  const bothDown = result.hpA === 0 && result.hpB === 0
  const note = result.winner === 'draw'
    ? 'Dead even.'
    : result.reason === 'damage'
      ? 'No one beat the boss. More damage wins.'
      : bothDown
        ? 'Both beat the boss on the same spin. More damage wins.'
        : null

  return [
    `DUEL · ${match.a.name} vs ${match.b.name}`,
    `Boss ${boss.depth}${boss.champion ? ' · CHAMPION' : boss.elite ? ' · ELITE' : ''} · ${boss.name} (${boss.maxHp} HP)`,
    duelHeadlineOf(result),
    `${match.a.name} ${result.totalA} dmg · ${match.b.name} ${result.totalB} dmg · ${turns} spin${turns === 1 ? '' : 's'}`,
    ...(note === null ? [] : [note]),
  ].join('\n')
}

export function duelIntroText(code: string, petName: string): string {
  return [
    `Side Quest duel code for ${petName}:`,
    code,
    `Send it to a friend. They run /pets duel ${code}. A shared /card link works too.`,
  ].join('\n')
}

export type DuelResolution = {
  result: DuelResult
  text: string
  summary: string
  link: string
  matchCode: string
}

/** Accept a bare duel code or a share link's `?d=` code. */
export function duelCodeFromInput(input: string): string {
  const trimmed = input.trim()
  const match = trimmed.match(/[?&]d=([^&#\s]+)/)

  if (match === null) return trimmed

  try {
    return decodeURIComponent(match[1] ?? '')
  } catch {
    return match[1] ?? ''
  }
}

const DuelRarities: readonly Rarity[] = ['common', 'rare', 'epic', 'mythic']

function duelCharmFromCard(charm: NonNullable<NonNullable<ReturnType<typeof decodePostcard>>['ch']>): DuelCharm {
  const rarity = DuelRarities.includes(charm.r as Rarity) ? (charm.r as Rarity) : 'common'
  const hit = charm.e?.match(/\+(\d+)% hit chance/) ?? null
  const luck = hit === null ? 0 : Math.min(0.25, Math.max(0, Number(hit[1]) / 100))

  return {
    name: charm.n,
    style: charm.s,
    ability: charm.a ?? 'guard',
    secondAbility: charm.a2 ?? null,
    boon: charm.bo ?? null,
    rarity,
    tier: Math.max(1, Math.floor(charm.t ?? 1)),
    luck,
  }
}

/** Turn a shared card link into the same pet snapshot a duel code carries. */
function opponentFromCard(code: string): DuelPet | null {
  const card = decodePostcard(code)

  if (card === null || card.v !== 2) return null

  const species = speciesOf(card.sp)

  if (species === null) return null

  return {
    name: card.nm ?? PET_LOOK[species].label,
    species,
    stage: stageOf(card.lvl),
    evolutions: Math.max(0, Math.floor(card.ev ?? 0)),
    power: Math.max(1, Math.floor(card.pwr)),
    depth: Math.max(1, Math.floor(card.boss)),
    charm: card.ch === undefined ? null : duelCharmFromCard(card.ch),
  }
}

export function resolveDuel(save: PetSave, opponentInput: string, now: number): DuelResolution | null {
  const code = duelCodeFromInput(opponentInput)
  const opponent = decodeDuel(code) ?? opponentFromCard(code)

  if (opponent === null) return null

  const a = duelPetOf(save)
  const seed = `${now.toString(36)}-${hashOf(`${encodeDuel(a)}|${code}|${now}`).toString(36)}`
  const match: DuelMatch = { v: DUEL_SCHEMA, a, b: opponent, seed }
  const result = simulateDuel(match)
  const matchCode = encodeDuelMatch(match)

  return {
    result,
    text: duelResultText(result),
    summary: duelHeadlineOf(result),
    link: duelUrlOf(matchCode),
    matchCode,
  }
}

export function duelAbilitiesOf(pet: DuelPet): CharmAbilityId[] {
  return pet.charm === null ? [] : charmAbilitiesOf(pet.charm)
}
