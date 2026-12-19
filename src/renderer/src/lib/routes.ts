export const sessionPath = (id: string): string => `/sessioni/${encodeURIComponent(id)}`
export const trackPath = (track: string, car?: string): string =>
  `/piste/${encodeURIComponent(track)}${car ? `?auto=${encodeURIComponent(car)}` : ''}`
export const driverPath = (name: string): string => `/piloti/${encodeURIComponent(name)}`
export const carPath = (car: string): string => `/garage/${encodeURIComponent(car)}`
