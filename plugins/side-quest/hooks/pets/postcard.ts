import { abilityIdOf, boonIdOf } from './abilities'
import { bossDisplayNameOf, bossGlyph } from './boss'
import { powerOf } from './engine'
import { chanceText, charmEffectText, styleOf } from './loot'
import { speciesOf } from './pet'
import type { CharmAbilityId, CharmBoonId, CharmStyle, PetSave, PetSpecies } from './types'
import type { Options } from './settings'

/** A compact, self-contained pet card. The share link carries it. */
export type PetPostcard = {
  v: 2
  sp: PetSpecies
  nm?: string
  lvl: number
  pwr: number
  /** Completed Evolve resets. */
  ev?: number
  /** Permanent power banked from earlier level tracks. */
  ep?: number
  /** Permanent power fused from charms. */
  kp?: number
  boss: number
  bn?: string
  bg?: string
  be?: boolean
  ch?: {
    n: string
    s: CharmStyle
    a?: CharmAbilityId
    a2?: CharmAbilityId
    bo?: CharmBoonId
    r: string
    t?: number
    e: string
    d?: string
  }
  /** Running record: wins, streak, best streak, champions, mythics. */
  rec?: { w: number; s: number; b: number; c: number; m: number }
  k?: string
  p?: string
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''

  return [...value.replace(/[\u0000-\u001f\u007f]/g, '').trim()].slice(0, max).join('')
}

function whole(value: unknown, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback

  return Math.min(max, Math.max(0, Math.floor(value)))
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

export function postcardOf(save: PetSave, options: Options, repo: string | null): PetPostcard {
  const card: PetPostcard = {
    v: 2,
    sp: save.pet.species,
    lvl: save.pet.level,
    pwr: powerOf(save),
    ...(save.pet.evolutions > 0 ? { ev: save.pet.evolutions } : {}),
    ...(save.pet.evolvedPower > 0 ? { ep: save.pet.evolvedPower } : {}),
    ...(save.pet.keepsakes > 0 ? { kp: save.pet.keepsakes } : {}),
    boss: save.boss.depth,
    bn: bossDisplayNameOf(save.boss.depth),
    bg: bossGlyph(save.boss.name),
    ...(save.boss.elite ? { be: true } : {}),
  }

  if (save.charm !== null) {
    card.ch = {
      n: cleanText(save.charm.name, 64),
      s: save.charm.style,
      a: save.charm.ability,
      ...(save.charm.secondAbility === null ? {} : { a2: save.charm.secondAbility }),
      ...(save.charm.boon === null ? {} : { bo: save.charm.boon }),
      r: save.charm.rarity,
      ...(save.charm.tier > 1 ? { t: save.charm.tier } : {}),
      e: charmEffectText(save.charm),
      d: chanceText(save.charm.dropChance),
    }
  }

  const rec = save.record
  if (rec.wins > 0 || rec.escapes > 0 || rec.champions > 0 || rec.mythics > 0) {
    card.rec = { w: rec.wins, s: rec.streak, b: rec.bestStreak, c: rec.champions, m: rec.mythics }
  }

  const petName = cleanText(save.pet.name, 20)
  const keeper = cleanText(options.keeperName, 32)
  const project = cleanText(repo?.trim() ?? '', 48)

  if (petName !== '') card.nm = petName
  if (keeper !== '') card.k = keeper
  if (project !== '') card.p = project

  return card
}

export function encodePostcard(card: PetPostcard): string {
  return base64UrlOf(utf8Bytes(JSON.stringify(card)))
}

const MAX_CODE_LENGTH = 16384

export function decodePostcard(code: string): PetPostcard | null {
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

  let raw: unknown

  try {
    raw = JSON.parse(text) as unknown
  } catch {
    return null
  }

  if (typeof raw !== 'object' || raw === null) return null

  const record = raw as Record<string, unknown>
  const species = speciesOf(record.sp)

  if (record.v !== 2 || species === null) return null

  const recRaw = typeof record.rec === 'object' && record.rec !== null ? (record.rec as Record<string, unknown>) : null
  const rec = recRaw === null
    ? undefined
    : {
        w: whole(recRaw.w, 0),
        s: whole(recRaw.s, 0),
        b: Math.max(whole(recRaw.b, 0), whole(recRaw.s, 0)),
        c: whole(recRaw.c, 0),
        m: whole(recRaw.m, 0),
      }
  const charmRaw = typeof record.ch === 'object' && record.ch !== null ? (record.ch as Record<string, unknown>) : null
  const charmStyle = charmRaw === null ? null : styleOf(charmRaw.s)
  const charmAbility = charmRaw === null ? null : abilityIdOf(charmRaw.a)
  const charmSecond = charmRaw === null ? null : abilityIdOf(charmRaw.a2)
  const charmBoon = charmRaw === null ? null : boonIdOf(charmRaw.bo)
  const charmName = charmRaw === null ? '' : cleanText(charmRaw.n, 64)
  const charmChance = charmRaw === null ? '' : cleanText(charmRaw.d, 16)
  const charm: PetPostcard['ch'] =
    charmRaw !== null && charmStyle !== null && charmName !== ''
      ? {
          n: charmName,
          s: charmStyle,
          ...(charmAbility === null ? {} : { a: charmAbility }),
          ...(charmSecond !== null && charmAbility !== null && charmSecond !== charmAbility ? { a2: charmSecond } : {}),
          ...(charmBoon === null ? {} : { bo: charmBoon }),
          r: typeof charmRaw.r === 'string' ? charmRaw.r.slice(0, 12) : 'common',
          ...(whole(charmRaw.t, 1, 1_000_000) > 1 ? { t: whole(charmRaw.t, 1, 1_000_000) } : {}),
          e: cleanText(charmRaw.e, 64),
          ...(charmChance === '' ? {} : { d: charmChance }),
        }
      : undefined

  return {
    v: 2,
    sp: species,
    ...(cleanText(record.nm, 20) === '' ? {} : { nm: cleanText(record.nm, 20) }),
    lvl: whole(record.lvl, 1),
    pwr: whole(record.pwr, 0),
    ...(whole(record.ev, 0) > 0 ? { ev: whole(record.ev, 0) } : {}),
    ...(whole(record.ep, 0) > 0 ? { ep: whole(record.ep, 0) } : {}),
    ...(whole(record.kp, 0) > 0 ? { kp: whole(record.kp, 0) } : {}),
    boss: whole(record.boss, 1),
    ...(cleanText(record.bn, 40) === '' ? {} : { bn: cleanText(record.bn, 40) }),
    ...(cleanText(record.bg, 8) === '' ? {} : { bg: cleanText(record.bg, 8) }),
    ...(record.be === true ? { be: true } : {}),
    ...(rec !== undefined && (rec.w > 0 || rec.c > 0 || rec.m > 0) ? { rec } : {}),
    ...(charm === undefined ? {} : { ch: charm }),
    ...(cleanText(record.k, 32) === '' ? {} : { k: cleanText(record.k, 32) }),
    ...(cleanText(record.p, 48) === '' ? {} : { p: cleanText(record.p, 48) }),
  }
}

export function shareUrlOf(code: string, base: string): string {
  return `${base}?d=${code}`
}
