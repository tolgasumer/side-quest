import { elementTitleOf } from './stage'
import type { Owned, Species } from './types'

/** The longest nickname the band, the guide and the card can all show comfortably. */
export const NICKNAME_MAX = 16

/**
 * Trims a name and drops control characters. An empty result clears the
 * nickname; the species name comes back as the fallback.
 */
export function cleanNickname(value: unknown): string {
  if (typeof value !== 'string') return ''

  return [...value
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')]
    .slice(0, NICKNAME_MAX)
    .join('')
}

/** The name a pet answers to: the nickname when one is set, else the species name. */
export function petNameOf(owned: Owned, species: Species): string {
  return owned.nickname ?? species.name
}

/** The full title, such as "Cinder the Beacon". Base pets answer to their name alone. */
export function petTitleOf(owned: Owned, species: Species): string {
  const title = elementTitleOf(species.affinity, owned.stars)
  const name = petNameOf(owned, species)

  return title === '' ? name : `${name} ${title}`
}
