import type { Body, Species } from './types'
import { hashOf } from './rng'

/** Five-row abstract shapes. No creature is traced from another game. */
const TEMPLATES: Record<Body, readonly string[]> = {
  blob: [
    '  ╭───╮  ',
    '  │ {eye} │  ',
    ' ╭┴───┴╮ ',
    ' │  {accent}  │ ',
    ' ╰─────╯ ',
  ],
  quad: [
    '  ╭─╮ ╭─╮  ',
    '  │ {eye} {eye} │  ',
    '  ╰─┬─┬─╯  ',
    '    │{accent}│    ',
    '   ╰─┴─╯   ',
  ],
  bird: [
    '    ╭─╮    ',
    '   ╭┤ {eye}│   ',
    '   │╰─┬╯   ',
    '   ╰─┬╯    ',
    '     {accent}     ',
  ],
  serpent: [
    '    ╭──╮    ',
    '   ╭┤ {eye}│   ',
    '   │╰──╯   ',
    '   ╰─╮     ',
    '     ╰─{accent}   ',
  ],
  shard: [
    '    ╱╲    ',
    '   ╱ {eye}╲   ',
    '  ╱  {accent} ╲  ',
    '  ╲    ╱  ',
    '   ╲╱   ',
  ],
  moth: [
    '  ╱╲   ╱╲  ',
    ' ╱  ╲ ╱  ╲ ',
    ' ╲ {eye} ╲╱ {eye} ╱ ',
    '  ╲  {accent}  ╱  ',
    '   ╲╱╲╱   ',
  ],
}

const EYES: readonly string[] = ['o', 'O', '0', '@', '*']
const ACCENTS: readonly string[] = ['*', '+', '#', '%', '~', '^', 'x']

/**
 * A patchling's five-line sprite. The seed varies the eye and the carried
 * accent; a three-star patchling is prismatic.
 */
export function spriteLines(species: Species, genomeSeed: string, isPrismatic: boolean): readonly string[] {
  const hash = hashOf(`${species.id}:${genomeSeed}`)
  const eye = EYES[hash % EYES.length] ?? 'o'
  const accent = isPrismatic ? '*' : (ACCENTS[(hash >>> 8) % ACCENTS.length] ?? '*')
  const template = TEMPLATES[species.body]

  return template.map(line => line.replaceAll('{eye}', eye).replaceAll('{accent}', accent))
}
