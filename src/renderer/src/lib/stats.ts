/**
 * Tutti i calcoli sulle sessioni. Funzioni pure, riusate anche da scripts/check-parser.ts.
 *
 * Definizioni:
 * - Giro valido: tempo numerico > 0.
 * - Giro pulito: valido, non è il giro 1, non è ingresso/uscita box, non guidato dall'IA,
 *   ed entro il 107% del giro migliore della sessione.
 * - Giro ideale: miglior S1 + miglior S2 + miglior S3 (dai giri validi).
 * - Passo: media e mediana dei giri puliti. Costanza: deviazione standard dei giri puliti
 *   e punteggio 0-100 = 100 - 40 × (coefficiente di variazione in %).
 * - Chiave di confronto: pista (TrackCourse) + auto (CarType).
 */
import type { Driver, IgnoredFile, Lap, PenaltyEvent, Session, SessionType, TrackLimitEvent } from './types'
import { SESSION_TYPE_LABEL } from './format'

export const CLEAN_LAP_THRESHOLD = 1.07
/** Giri puliti minimi per calcolare passo e costanza. */
export const MIN_CLEAN_LAPS = 3

export type SectorIndex = 0 | 1 | 2
export const SECTORS: readonly SectorIndex[] = [0, 1, 2]

export type TimedLap = Lap & { time: number }

export interface MySession {
  id: string
  /** Titolo dato nell'app; null = titolo automatico (tipo e pista). */
  title: string | null
  session: Session
  me: Driver
  type: SessionType
  /** Millisecondi epoch dell'inizio sessione. */
  date: number
  track: string
  car: string
  carClass: string
  key: string
  laps: Lap[]
  validLaps: TimedLap[]
  cleanLaps: TimedLap[]
  bestLap: TimedLap | null
  bestTime: number | null
  /** Miglior settore della sessione (dai giri validi). */
  bestSectors: [number | null, number | null, number | null]
  /** Miglior settore tra i soli giri puliti (usato per l'andamento nel tempo). */
  cleanBestSectors: [number | null, number | null, number | null]
  ideal: number | null
  paceMean: number | null
  paceMedian: number | null
  stdev: number | null
  consistency: number | null
  km: number
  driveSeconds: number
  trackLimits: TrackLimitEvent[]
  /** Eventi di track limits che hanno invalidato un giro o dato penalità. */
  trackLimitStrikes: TrackLimitEvent[]
  penalties: PenaltyEvent[]
  contacts: number
}

export interface SectorRecord {
  time: number
  sessionId: string
  date: number
  lapNum: number
  car: string
  type: SessionType
}

export interface LapRecord {
  time: number
  sessionId: string
  date: number
  lap: TimedLap
  type: SessionType
}

export interface ComboRecords {
  key: string
  track: string
  car: string
  carClass: string
  /** Sessioni in ordine cronologico. */
  sessions: MySession[]
  bestLap: LapRecord | null
  bestSectors: [SectorRecord | null, SectorRecord | null, SectorRecord | null]
  ideal: number | null
}

/* ---------- utilità numeriche ---------- */

export function isTimed(lap: Lap): lap is TimedLap {
  return lap.time !== null && lap.time > 0
}

export function sectorOf(lap: Lap, i: SectorIndex): number | null {
  return i === 0 ? lap.s1 : i === 1 ? lap.s2 : lap.s3
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null
  return values.reduce((a, b) => a + b, 0) / values.length
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/** Deviazione standard campionaria. */
export function stdev(values: number[]): number | null {
  if (values.length < 2) return null
  const m = values.reduce((a, b) => a + b, 0) / values.length
  const v = values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1)
  return Math.sqrt(v)
}

export function consistencyScore(sd: number | null, avg: number | null): number | null {
  if (sd === null || avg === null || avg <= 0) return null
  const cvPct = (sd / avg) * 100
  return Math.round(Math.min(100, Math.max(0, 100 - cvPct * 40)))
}

function minOrNull(values: Array<number | null>): number | null {
  let best: number | null = null
  for (const v of values) if (v !== null && (best === null || v < best)) best = v
  return best
}

export function comboKey(track: string, car: string): string {
  return `${track}\u001f${car}`
}

/* ---------- identificazione del pilota ---------- */

/**
 * Il pilota sono io: nelle sessioni offline c'è un solo isPlayer=1 (peso alto);
 * online isPlayer=1 vale per tutti gli umani (peso basso). Senza isPlayer: nome più frequente.
 */
export function identifyPlayer(sessions: Session[]): string | null {
  const score = new Map<string, number>()
  const freq = new Map<string, number>()
  for (const s of sessions) {
    const players = s.drivers.filter((d) => d.isPlayer)
    const weight = players.length === 1 ? 10 : 1
    for (const d of players) score.set(d.name, (score.get(d.name) ?? 0) + weight)
    for (const d of s.drivers) freq.set(d.name, (freq.get(d.name) ?? 0) + 1)
  }
  const pick = (m: Map<string, number>): string | null => {
    let best: string | null = null
    let max = 0
    for (const [name, n] of m) if (n > max) [best, max] = [name, n]
    return best
  }
  return pick(score) ?? pick(freq)
}

/* ---------- sessione personale ---------- */

function driveSeconds(laps: Lap[]): number {
  let total = 0
  for (let i = 0; i < laps.length; i++) {
    const l = laps[i]
    const next = laps[i + 1]
    if (l.time !== null) total += l.time
    else if (next && l.startEt !== null && next.startEt !== null && next.startEt > l.startEt) {
      total += next.startEt - l.startEt
    } else total += (l.s1 ?? 0) + (l.s2 ?? 0) + (l.s3 ?? 0)
  }
  return total
}

type SectorTriple = [number | null, number | null, number | null]

function sectorMins(laps: Lap[]): SectorTriple {
  return SECTORS.map((i) => minOrNull(laps.map((l) => sectorOf(l, i)))) as SectorTriple
}

export function isCleanLap(lap: Lap, sessionBest: number | null): lap is TimedLap {
  return (
    isTimed(lap) &&
    sessionBest !== null &&
    lap.num > 1 &&
    !lap.pitIn &&
    !lap.pitOut &&
    !lap.aiControlled &&
    lap.time <= sessionBest * CLEAN_LAP_THRESHOLD
  )
}

export function buildMySession(session: Session, me: Driver): MySession {
  const laps = me.laps
  const validLaps = laps.filter((l) => isTimed(l) && !l.aiControlled) as TimedLap[]
  let bestLap: TimedLap | null = null
  for (const l of validLaps) if (!bestLap || l.time < bestLap.time) bestLap = l
  const bestTime = bestLap?.time ?? null
  const cleanLaps = laps.filter((l) => isCleanLap(l, bestTime)) as TimedLap[]
  const bestSectors = sectorMins(validLaps)
  const cleanBestSectors = sectorMins(cleanLaps)
  const ideal = bestSectors.every((v) => v !== null)
    ? (bestSectors as number[]).reduce((a, b) => a + b, 0)
    : null

  const enoughClean = cleanLaps.length >= MIN_CLEAN_LAPS
  const times = cleanLaps.map((l) => l.time)
  const paceMean = enoughClean ? mean(times) : null
  const sd = enoughClean ? stdev(times) : null

  const trackLimits = session.trackLimits.filter((t) => t.driver === me.name)
  return {
    id: session.id,
    title: null,
    session,
    me,
    type: session.type,
    date: session.dateTime * 1000,
    track: session.trackCourse,
    car: me.carType,
    carClass: me.carClass,
    key: comboKey(session.trackCourse, me.carType),
    laps,
    validLaps,
    cleanLaps,
    bestLap,
    bestTime,
    bestSectors,
    cleanBestSectors,
    ideal,
    paceMean,
    paceMedian: enoughClean ? median(times) : null,
    stdev: sd,
    consistency: consistencyScore(sd, paceMean),
    km: (laps.length * session.trackLength) / 1000,
    driveSeconds: driveSeconds(laps),
    trackLimits,
    trackLimitStrikes: trackLimits.filter((t) => !/no further action/i.test(t.resolution)),
    penalties: session.penalties.filter((p) => p.driver === me.name),
    contacts: session.incidents.filter((i) => i.driver === me.name).length
  }
}

/** Seleziona le sessioni in cui ho girato; le altre finiscono tra i file ignorati. */
export function buildMySessions(
  sessions: Session[],
  playerName: string
): { mine: MySession[]; ignored: IgnoredFile[] } {
  const mine: MySession[] = []
  const ignored: IgnoredFile[] = []
  for (const s of sessions) {
    const me = s.drivers.find((d) => d.name === playerName)
    if (!me) ignored.push({ fileName: s.fileName, reason: `${playerName} non è nella sessione` })
    else if (me.laps.length === 0) ignored.push({ fileName: s.fileName, reason: 'Nessun giro percorso' })
    else mine.push(buildMySession(s, me))
  }
  mine.sort((a, b) => a.date - b.date || a.id.localeCompare(b.id))
  return { mine, ignored }
}

/* ---------- record ---------- */

export function bestSectorsOf(
  sessions: MySession[]
): [SectorRecord | null, SectorRecord | null, SectorRecord | null] {
  const out: [SectorRecord | null, SectorRecord | null, SectorRecord | null] = [null, null, null]
  for (const ms of sessions) {
    for (const lap of ms.validLaps) {
      for (const i of SECTORS) {
        const v = sectorOf(lap, i)
        const cur = out[i]
        if (v !== null && (!cur || v < cur.time)) {
          out[i] = { time: v, sessionId: ms.id, date: ms.date, lapNum: lap.num, car: ms.car, type: ms.type }
        }
      }
    }
  }
  return out
}

export function bestLapOf(sessions: MySession[]): LapRecord | null {
  let best: LapRecord | null = null
  for (const ms of sessions) {
    if (ms.bestLap && (!best || ms.bestLap.time < best.time)) {
      best = { time: ms.bestLap.time, sessionId: ms.id, date: ms.date, lap: ms.bestLap, type: ms.type }
    }
  }
  return best
}

export function idealOf(sectors: Array<SectorRecord | null>): number | null {
  if (sectors.some((s) => s === null)) return null
  return sectors.reduce((a, s) => a + (s as SectorRecord).time, 0)
}

export function buildCombos(mine: MySession[]): Map<string, ComboRecords> {
  const groups = new Map<string, MySession[]>()
  for (const ms of mine) {
    const list = groups.get(ms.key)
    if (list) list.push(ms)
    else groups.set(ms.key, [ms])
  }
  const combos = new Map<string, ComboRecords>()
  for (const [key, sessions] of groups) {
    sessions.sort((a, b) => a.date - b.date)
    const bestSectors = bestSectorsOf(sessions)
    combos.set(key, {
      key,
      track: sessions[0].track,
      car: sessions[0].car,
      carClass: sessions[0].carClass,
      sessions,
      bestLap: bestLapOf(sessions),
      bestSectors,
      ideal: idealOf(bestSectors)
    })
  }
  return combos
}

/* ---------- colori dei giri ---------- */

/** pb = viola (record di sempre), best = verde (migliore della sessione), slower = giallo. */
export type TimingColor = 'pb' | 'best' | 'slower' | 'none'

export function lapTimeColor(lap: Lap, prev: Lap | null, ms: MySession, combo: ComboRecords | undefined): TimingColor {
  if (!isTimed(lap) || lap.aiControlled) return 'none'
  if (combo?.bestLap && combo.bestLap.sessionId === ms.id && combo.bestLap.lap.num === lap.num) return 'pb'
  if (ms.bestLap && ms.bestLap.num === lap.num) return 'best'
  if (prev && isTimed(prev) && lap.time > prev.time) return 'slower'
  return 'none'
}

export function sectorColor(
  lap: Lap,
  prev: Lap | null,
  i: SectorIndex,
  ms: MySession,
  combo: ComboRecords | undefined
): TimingColor {
  const v = sectorOf(lap, i)
  if (v === null || !isTimed(lap) || lap.aiControlled) return 'none'
  const rec = combo?.bestSectors[i]
  if (rec && rec.sessionId === ms.id && rec.lapNum === lap.num) return 'pb'
  if (ms.bestSectors[i] === v) return 'best'
  const pv = prev && isTimed(prev) ? sectorOf(prev, i) : null
  if (pv !== null && v > pv) return 'slower'
  return 'none'
}

/* ---------- progressi e record recenti ---------- */

export interface PbStep {
  session: MySession
  sessionBest: number | null
  /** PB dopo questa sessione. */
  pb: number | null
  /** Miglioramento rispetto al PB precedente (positivo = più veloce); null se nessun PB battuto. */
  improvement: number | null
  previousPb: number | null
}

export function pbHistory(combo: ComboRecords): PbStep[] {
  let pb: number | null = null
  return combo.sessions.map((session) => {
    const sb = session.bestTime
    const previousPb = pb
    let improvement: number | null = null
    if (sb !== null && (pb === null || sb < pb)) {
      if (pb !== null) improvement = pb - sb
      pb = sb
    }
    return { session, sessionBest: sb, pb, improvement, previousPb }
  })
}

export interface RecordEvent {
  session: MySession
  time: number
  previous: number
  improvement: number
}

/** PB battuti (esclusa la prima volta su una combinazione), dal più recente. */
export function recentRecords(combos: Map<string, ComboRecords>, limit = 8): RecordEvent[] {
  const events: RecordEvent[] = []
  for (const combo of combos.values()) {
    for (const step of pbHistory(combo)) {
      if (step.improvement !== null && step.previousPb !== null && step.sessionBest !== null) {
        events.push({
          session: step.session,
          time: step.sessionBest,
          previous: step.previousPb,
          improvement: step.improvement
        })
      }
    }
  }
  return events.sort((a, b) => b.session.date - a.session.date).slice(0, limit)
}

/* ---------- riepiloghi ---------- */

export interface Totals {
  sessions: number
  laps: number
  validLaps: number
  km: number
  hours: number
  tracks: number
  cars: number
}

export function totals(mine: MySession[]): Totals {
  return {
    sessions: mine.length,
    laps: mine.reduce((a, s) => a + s.laps.length, 0),
    validLaps: mine.reduce((a, s) => a + s.validLaps.length, 0),
    km: mine.reduce((a, s) => a + s.km, 0),
    hours: mine.reduce((a, s) => a + s.driveSeconds, 0) / 3600,
    tracks: new Set(mine.map((s) => s.track)).size,
    cars: new Set(mine.map((s) => s.car)).size
  }
}

export interface TrackSummary {
  track: string
  venue: string
  sessions: MySession[]
  laps: number
  km: number
  best: LapRecord | null
  bestCar: string | null
  lastDate: number
}

export function trackSummaries(mine: MySession[]): TrackSummary[] {
  const map = new Map<string, MySession[]>()
  for (const ms of mine) {
    const l = map.get(ms.track)
    if (l) l.push(ms)
    else map.set(ms.track, [ms])
  }
  return [...map.entries()]
    .map(([track, sessions]) => {
      const best = bestLapOf(sessions)
      return {
        track,
        venue: sessions[0].session.trackVenue,
        sessions,
        laps: sessions.reduce((a, s) => a + s.laps.length, 0),
        km: sessions.reduce((a, s) => a + s.km, 0),
        best,
        bestCar: best ? (sessions.find((s) => s.id === best.sessionId)?.car ?? null) : null,
        lastDate: Math.max(...sessions.map((s) => s.date))
      }
    })
    .sort((a, b) => b.laps - a.laps)
}

export interface LeaderboardEntry {
  session: MySession
  lap: TimedLap
  time: number
  delta: number
}

/** Classifica: un giro (il migliore) per sessione, dal più veloce. */
export function leaderboard(sessions: MySession[]): LeaderboardEntry[] {
  const rows = sessions
    .filter((s): s is MySession & { bestLap: TimedLap } => s.bestLap !== null)
    .map((s) => ({ session: s, lap: s.bestLap, time: s.bestLap.time }))
    .sort((a, b) => a.time - b.time || a.session.date - b.session.date)
  const first = rows[0]?.time ?? 0
  return rows.map((r) => ({ ...r, delta: r.time - first }))
}

/** Miglior passo gara (media dei giri puliti) tra le sessioni R. */
export function bestRacePace(sessions: MySession[]): MySession | null {
  let best: MySession | null = null
  for (const s of sessions) {
    if (s.type !== 'R' || s.paceMean === null) continue
    if (!best || s.paceMean < (best.paceMean as number)) best = s
  }
  return best
}

/* ---------- dove migliorare ---------- */

export interface SectorInsight {
  sector: SectorIndex
  allTimeBest: number | null
  /** Distacco medio delle ultime sessioni dal miglior settore di sempre. */
  recentGap: number | null
  /** Guadagno: media sessioni precedenti − media ultime sessioni (positivo = migliorato). */
  gain: number | null
}

export interface ImprovementReport {
  window: number
  sessionsUsed: number
  sectors: SectorInsight[]
  weakest: SectorInsight | null
  mostImproved: SectorInsight | null
  messages: string[]
}

function fmtSec(v: number): string {
  return `${v.toFixed(v >= 10 ? 1 : v >= 1 ? 2 : 3)}s`.replace('.', ',')
}

export function improvementReport(combo: ComboRecords, window = 3): ImprovementReport {
  const withSectors = combo.sessions.filter((s) => s.cleanBestSectors.every((v) => v !== null))
  const recent = withSectors.slice(-window)
  const previous = withSectors.slice(-window * 2, -window)

  const sectors: SectorInsight[] = SECTORS.map((i) => {
    const allTimeBest = combo.bestSectors[i]?.time ?? null
    const rec = recent.map((s) => s.cleanBestSectors[i]).filter((v): v is number => v !== null)
    const prev = previous.map((s) => s.cleanBestSectors[i]).filter((v): v is number => v !== null)
    const recMean = mean(rec)
    const prevMean = mean(prev)
    return {
      sector: i,
      allTimeBest,
      recentGap: allTimeBest !== null && recMean !== null ? recMean - allTimeBest : null,
      gain: recMean !== null && prevMean !== null ? prevMean - recMean : null
    }
  })

  const weakest = sectors
    .filter((s) => s.recentGap !== null)
    .sort((a, b) => (b.recentGap as number) - (a.recentGap as number))[0] ?? null
  const gains = sectors.filter((s) => s.gain !== null).sort((a, b) => (b.gain as number) - (a.gain as number))
  const mostImproved = gains[0] && (gains[0].gain as number) > 0.005 ? gains[0] : null

  const n = recent.length
  const label = n === 1 ? "nell'ultima sessione" : `nelle ultime ${n} sessioni`
  const messages: string[] = []
  if (withSectors.length < 2) {
    messages.push('Servono almeno due sessioni con giri puliti per vedere dove migliori.')
  } else {
    if (mostImproved) {
      messages.push(
        `${label[0].toUpperCase()}${label.slice(1)} hai guadagnato ${fmtSec(mostImproved.gain as number)} nel Settore ${mostImproved.sector + 1} rispetto alle ${previous.length === 1 ? 'sessione' : `${previous.length} sessioni`} precedenti.`
      )
    } else if (gains.length > 0) {
      messages.push(`${label[0].toUpperCase()}${label.slice(1)} non hai guadagnato tempo in nessun settore rispetto a prima.`)
    }
    if (weakest && (weakest.recentGap as number) > 0.005) {
      messages.push(
        `Perdi di più nel Settore ${weakest.sector + 1}: ${label} sei in media a ${fmtSec(weakest.recentGap as number)} dal tuo miglior settore.`
      )
    }
    const lost = gains
      .filter((g) => (g.gain as number) < -0.05)
      .sort((a, b) => a.sector - b.sector)
    for (const g of lost) {
      messages.push(`Nel Settore ${g.sector + 1} sei più lento di ${fmtSec(-(g.gain as number))} rispetto a prima.`)
    }
  }

  return { window, sessionsUsed: n, sectors, weakest, mostImproved, messages }
}

/* ---------- elenchi per i filtri ---------- */

export function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b, 'it'))
}

export function sessionPaceLabel(type: SessionType): string {
  return type === 'R' ? 'Passo gara' : type === 'P' ? 'Passo di prova' : 'Passo'
}

/** Titolo da mostrare: quello dato nell'app oppure "Gara a Monza". */
export function sessionTitle(ms: MySession): string {
  return ms.title ?? `${SESSION_TYPE_LABEL[ms.type]} a ${ms.track}`
}
