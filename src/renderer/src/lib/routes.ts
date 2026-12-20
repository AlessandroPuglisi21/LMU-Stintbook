export const sessionPath = (id: string): string => `/sessioni/${encodeURIComponent(id)}`
export const trackPath = (track: string, car?: string): string =>
  `/piste/${encodeURIComponent(track)}${car ? `?auto=${encodeURIComponent(car)}` : ''}`
/** Pagina del pilota; con una sessione si apre già sul confronto di quella sessione. */
export const driverPath = (name: string, sessionId?: string): string =>
  `/piloti/${encodeURIComponent(name)}${sessionId ? `?sessione=${encodeURIComponent(sessionId)}` : ''}`
export const carPath = (car: string): string => `/garage/${encodeURIComponent(car)}`

/**
 * Stato di navigazione: chi apre una pagina può dire da dove arriva ("‹ Gara a Monza").
 * La pagina di arrivo torna indietro nella cronologia, quindi ritrova scheda, pagina e posizione.
 */
export interface NavState {
  back?: { label: string }
}

export const fromHere = (label: string): { state: NavState } => ({ state: { back: { label } } })

/** Etichetta di ritorno dallo stato di navigazione, se valida. */
export function backLabelOf(state: unknown): string | null {
  const label = (state as NavState | null)?.back?.label
  return typeof label === 'string' && label ? label : null
}
