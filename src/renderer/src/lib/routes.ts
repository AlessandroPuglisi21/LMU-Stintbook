export const sessionPath = (id: string): string => `/sessioni/${encodeURIComponent(id)}`
export const trackPath = (track: string, car?: string): string =>
  `/piste/${encodeURIComponent(track)}${car ? `?auto=${encodeURIComponent(car)}` : ''}`
