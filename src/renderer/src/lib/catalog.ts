/** Riepiloghi per il Garage e per le schede: auto, numeri di gara, piste di ogni auto. */
import { bestLapOf, type LapRecord, type MySession } from './stats'

export interface CarSummary {
  car: string
  carClass: string
  /** Numero di gara usato più spesso con questa auto. */
  number: string | null
  team: string | null
  sessions: MySession[]
  laps: number
  km: number
  hours: number
  tracks: string[]
  lastDate: number
}

function mostCommon(values: string[]): string | null {
  const m = new Map<string, number>()
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1)
  let best: string | null = null
  let n = 0
  for (const [k, c] of m) if (c > n) [best, n] = [k, c]
  return best
}

export function carSummaries(mine: MySession[]): CarSummary[] {
  const map = new Map<string, MySession[]>()
  for (const ms of mine) {
    const l = map.get(ms.car)
    if (l) l.push(ms)
    else map.set(ms.car, [ms])
  }
  return [...map.entries()]
    .map(([car, sessions]) => {
      const trackLaps = new Map<string, number>()
      for (const s of sessions) trackLaps.set(s.track, (trackLaps.get(s.track) ?? 0) + s.laps.length)
      return {
        car,
        carClass: mostCommon(sessions.map((s) => s.carClass)) ?? sessions[0].carClass,
        number: mostCommon(sessions.map((s) => s.me.carNumber)),
        team: mostCommon(sessions.map((s) => s.me.teamName)),
        sessions,
        laps: sessions.reduce((a, s) => a + s.laps.length, 0),
        km: sessions.reduce((a, s) => a + s.km, 0),
        hours: sessions.reduce((a, s) => a + s.driveSeconds, 0) / 3600,
        tracks: [...trackLaps.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t),
        lastDate: Math.max(...sessions.map((s) => s.date))
      }
    })
    .sort((a, b) => b.laps - a.laps)
}

export interface CarTrack {
  track: string
  venue: string
  length: number
  sessions: MySession[]
  best: LapRecord | null
  lastDate: number
}

/** Le piste di un'auto, con il record su ognuna. */
export function carTracks(sessions: MySession[]): CarTrack[] {
  const map = new Map<string, MySession[]>()
  for (const ms of sessions) {
    const l = map.get(ms.track)
    if (l) l.push(ms)
    else map.set(ms.track, [ms])
  }
  return [...map.entries()]
    .map(([track, list]) => ({
      track,
      venue: list[0].session.trackVenue,
      length: list[0].session.trackLength,
      sessions: list,
      best: bestLapOf(list),
      lastDate: Math.max(...list.map((s) => s.date))
    }))
    .sort((a, b) => b.sessions.length - a.sessions.length)
}

/** Dati per disegnare la mappa della pista di una sessione. */
export const mapOf = (ms: MySession): { venue: string; course: string; length: number } => ({
  venue: ms.session.trackVenue,
  course: ms.track,
  length: ms.session.trackLength
})
