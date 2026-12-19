/** Modello dati dei file dei risultati di LMU (formato rFactor2). */

/** P = prove, Q = qualifica, R = gara, W = warmup. */
export type SessionType = 'P' | 'Q' | 'R' | 'W'

export interface TyreWear {
  fl: number
  fr: number
  rl: number
  rr: number
}

export interface Lap {
  num: number
  /** Posizione al termine del giro (attributo p). */
  position: number | null
  /** Tempo di sessione all'inizio del giro (attributo et), in secondi. */
  startEt: number | null
  /** Tempo del giro in secondi; null se il giro non ha tempo (--.----). */
  time: number | null
  s1: number | null
  s2: number | null
  s3: number | null
  /** km/h */
  topSpeed: number | null
  /** Frazione 0-1 di carburante rimasto e consumato nel giro. */
  fuel: number | null
  fuelUsed: number | null
  /** Frazione 0-1 di energia virtuale rimasta e consumata nel giro. */
  ve: number | null
  veUsed: number | null
  /** Usura gomme, 1 = nuova. */
  wear: TyreWear | null
  frontCompound: string | null
  rearCompound: string | null
  /** Giro con ingresso ai box (attributo pit="1"). */
  pitIn: boolean
  /** Giro di uscita dai box (il giro precedente era un ingresso). */
  pitOut: boolean
  /** Giro guidato dall'IA secondo ControlAndAids. */
  aiControlled: boolean
}

export interface Driver {
  name: string
  isPlayer: boolean
  connected: boolean
  carType: string
  carClass: string
  vehName: string
  carNumber: string
  teamName: string
  category: string
  position: number | null
  classPosition: number | null
  gridPos: number | null
  classGridPos: number | null
  lapsCompleted: number
  pitstops: number
  finishStatus: string
  dnfReason: string | null
  bestLapTime: number | null
  finishTime: number | null
  laps: Lap[]
}

export interface TrackLimitEvent {
  driver: string
  /** Giro in cui è avvenuto (Lap dell'XML + 1: l'XML conta i giri completati). */
  lap: number
  resolution: string
  points: number | null
  et: number | null
}

export interface PenaltyEvent {
  driver: string | null
  text: string
  et: number | null
}

export interface IncidentEvent {
  driver: string
  text: string
  /** true = contatto con un'altra vettura, false = con un oggetto/barriera. */
  withVehicle: boolean
  et: number | null
}

export interface Session {
  /** Nome del file, usato come identificativo. */
  id: string
  fileName: string
  mtimeMs: number
  type: SessionType
  /** Nome del tag XML della sessione (Practice1, Qualify, Race, Warmup). */
  sessionTag: string
  setting: string
  serverName: string | null
  /** Unix time in secondi dell'inizio sessione. */
  dateTime: number
  timeString: string
  trackVenue: string
  trackCourse: string
  trackEvent: string
  /** Metri. */
  trackLength: number
  gameVersion: string
  /** Durata impostata della sessione in minuti. */
  minutes: number | null
  raceLaps: number | null
  damageMult: number | null
  fuelMult: number | null
  tireMult: number | null
  mechFailRate: number | null
  drivers: Driver[]
  trackLimits: TrackLimitEvent[]
  penalties: PenaltyEvent[]
  incidents: IncidentEvent[]
}

export interface IgnoredFile {
  fileName: string
  reason: string
}

export type ParseResult = { ok: true; session: Session } | { ok: false; reason: string }
