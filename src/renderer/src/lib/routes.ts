export const sessionPath = (id: string): string => `/sessioni/${encodeURIComponent(id)}`
export const trackPath = (track: string, car?: string): string =>
  `/piste/${encodeURIComponent(track)}${car ? `?auto=${encodeURIComponent(car)}` : ''}`
/** Pagina del pilota; con una sessione si apre già sul confronto di quella sessione. */
export const driverPath = (name: string, sessionId?: string): string =>
  `/piloti/${encodeURIComponent(name)}${sessionId ? `?sessione=${encodeURIComponent(sessionId)}` : ''}`
export const carPath = (car: string): string => `/garage/${encodeURIComponent(car)}`
