/**
 * Contorni delle piste da OpenStreetMap (generati da scripts/fetch-tracks.mjs).
 * Si sceglie il circuito dalle parole chiave di TrackVenue/TrackCourse e la variante con la lunghezza più vicina.
 */
import data from '../assets/track-maps.json'

export interface TrackLayoutMap {
  name: string
  length: number
  d: string
  viewBox: string
}

interface VenueMap {
  id: string
  name: string
  keys: string[]
  layouts: TrackLayoutMap[]
}

const venues = (data as { venues: VenueMap[] }).venues
export const MAP_ATTRIBUTION = (data as { attribution: string }).attribution

const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

const cache = new Map<string, TrackLayoutMap | null>()

const venueOf = (venue: string, course: string): VenueMap | undefined => {
  const text = normalize(`${course} ${venue}`)
  return venues.find((x) => x.keys.some((k) => text.includes(k)))
}

/** Id del circuito (es. "monza") per una pista dei risultati; null se non è tra quelli noti. */
export function venueIdOf(venue: string, course: string): string | null {
  return venueOf(venue, course)?.id ?? null
}

/** Variante principale di un circuito (la prima: quella usata nel WEC o nell'ELMS). */
export function mainLayout(id: string): TrackLayoutMap | null {
  return venues.find((v) => v.id === id)?.layouts[0] ?? null
}

/** Mappa per una pista dei risultati; null se il circuito non è tra quelli noti. */
export function trackMap(venue: string, course: string, lengthM: number): TrackLayoutMap | null {
  const key = `${venue}|${course}|${Math.round(lengthM)}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const v = venueOf(venue, course)
  let best: TrackLayoutMap | null = null
  if (v && v.layouts.length) {
    best = v.layouts.reduce((a, l) => (Math.abs(l.length - lengthM) < Math.abs(a.length - lengthM) ? l : a))
    // Meglio nessuna mappa che quella di un'altra variante (es. il circuito corto al posto del lungo).
    if (lengthM > 0 && Math.abs(best.length - lengthM) / lengthM > 0.08) best = null
  }
  cache.set(key, best)
  return best
}
