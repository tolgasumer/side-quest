import { speciesOf } from './catalog'
import { activeOwned } from './engine'
import { petTitleOf } from './names'
import type { Options } from './settings'
import type { Save } from './types'

/** A compact, self-contained postcard. It is the share link and the visit code. */
export type Postcard = {
  v: 1
  s: string
  t: string
  st: number
  h: number
  p?: string
  k?: string
  e?: number
  te?: number
  c?: number
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'

const cleanText = (value: unknown, max: number): string => {
  if (typeof value !== 'string') return ''

  return [...value.replace(/[\u0000-\u001f\u007f]/g, '').trim()]
    .slice(0, max)
    .join('')
}

const whole = (value: unknown, fallback: number, max: number): number => {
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
      text += String.fromCodePoint(first)
      index += 1
      continue
    }

    const size = first >= 0xf0 ? 4 : first >= 0xe0 ? 3 : first >= 0xc0 ? 2 : 0

    if (size === 0 || index + size > bytes.length) return null

    let code = first & (size === 4 ? 0x07 : size === 3 ? 0x0f : 0x1f)

    for (let offset = 1; offset < size; offset += 1) {
      const next = bytes[index + offset] ?? 0

      if ((next & 0xc0) !== 0x80) return null

      code = (code << 6) | (next & 0x3f)
    }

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

export function postcardOf(save: Save, options: Options, repo: string | null): Postcard | null {
  const active = activeOwned(save)
  const species = active === null ? null : speciesOf(active.speciesId)

  if (active === null || species === null) return null

  const project = cleanText(repo?.trim() ?? '', 48)
  const keeper = cleanText(options.keeperName, 32)

  return {
    v: 1,
    s: species.id,
    t: petTitleOf(active, species),
    st: Math.min(3, Math.max(1, Math.floor(active.stars))),
    h: Math.max(0, Math.floor(save.stats.hatches)),
    ...(project === '' ? {} : { p: project }),
    ...(keeper === '' ? {} : { k: keeper }),
    e: Math.max(0, Math.floor(save.stats.edits)),
    te: Math.max(0, Math.floor(save.stats.testsGreen)),
    c: Math.max(0, Math.floor(save.stats.commits)),
  }
}

export function encodePostcard(card: Postcard): string {
  return base64UrlOf(utf8Bytes(JSON.stringify(card)))
}

export function decodePostcard(code: string): Postcard | null {
  const trimmed = code.trim()

  if (trimmed === '') return null

  const bytes = bytesOfBase64Url(trimmed)

  if (bytes === null || bytes.length === 0) return null

  const text = utf8Text(bytes)

  if (text === null) return null

  let raw: unknown

  try {
    raw = JSON.parse(text) as unknown
  } catch {
    return null
  }

  if (typeof raw !== 'object' || raw === null) return null

  const record = raw as Record<string, unknown>
  const speciesId = cleanText(record.s, 32)
  const title = cleanText(record.t, 64)

  if (record.v !== 1 || speciesOf(speciesId) === null || title === '') return null

  const stars = whole(record.st, 1, 3)
  const hatches = whole(record.h, 0, Number.MAX_SAFE_INTEGER)
  const project = cleanText(record.p, 48)
  const keeper = cleanText(record.k, 32)
  const edits = whole(record.e, 0, Number.MAX_SAFE_INTEGER)
  const tests = whole(record.te, 0, Number.MAX_SAFE_INTEGER)
  const commits = whole(record.c, 0, Number.MAX_SAFE_INTEGER)

  return {
    v: 1,
    s: speciesId,
    t: title,
    st: stars,
    h: hatches,
    ...(project === '' ? {} : { p: project }),
    ...(keeper === '' ? {} : { k: keeper }),
    e: edits,
    te: tests,
    c: commits,
  }
}

export function shareUrlOf(code: string, base: string): string {
  return `${base}${base.includes('?') ? '&' : '?'}d=${code}`
}
