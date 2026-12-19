export const sessionPath = (id: string): string => `/sessioni/${encodeURIComponent(id)}`
export const trackPath = (track: string): string => `/piste/${encodeURIComponent(track)}`
export const progressPath = (key: string): string => `/progressi?combo=${encodeURIComponent(key)}`
