/**
 * Gli altri piloti: classifiche di sessione, confronti diretti e classifiche per pista.
 * Le statistiche di ogni pilota usano le stesse definizioni del pilota utente
 * (giro valido, giro pulito, passo, costanza): `buildMySession` vale per qualsiasi Driver.
 */
import { buildMySession, median, type MySession } from './stats'
import type { Driver, Session } from './types'

export interface FieldEntry {
  name: string
  driver: Driver
  stats: MySession
  isMe: boolean
  /** Pilota umano. Online lo sono tutti; offline gli avversari sono l'IA. */
  isHuman: boolean
}

const fieldCache = new WeakMap<Session, { player: string; entries: FieldEntry[] }>()

/** Tutti i piloti della sessione che hanno percorso almeno un giro. */
export function sessionField(session: Session, playerName: string): FieldEntry[] {
  const hit = fieldCache.get(session)
  if (hit && hit.player === playerName) return hit.entries
  const entries = session.drivers
    .filter((d) => d.laps.length > 0)
    .map((d) => ({
      name: d.name,
      driver: d,
      stats: buildMySession(session, d),
      isMe: d.name === playerName,
      isHuman: d.isPlayer || d.name === playerName
    }))
  fieldCache.set(session, { player: playerName, entries })
  return entries
}

export function fieldClasses(field: FieldEntry[]): string[] {
  return [...new Set(field.map((e) => e.driver.carClass))]
}

const byNumber = (x: number | null | undefined, y: number | null | undefined): number =>
  (x ?? Number.POSITIVE_INFINITY) - (y ?? Number.POSITIVE_INFINITY)

/**
 * Classifica della sessione, assoluta o di una classe.
 * Gara: posizione d'arrivo del file. Prove e qualifica: giro migliore, chi non ha tempi in fondo.
 */
export function standings(field: FieldEntry[], type: Session['type'], carClass: string | null): FieldEntry[] {
  const list = carClass ? field.filter((e) => e.driver.carClass === carClass) : [...field]
  if (type === 'R') {
    const pos = (e: FieldEntry): number | null => (carClass ? e.driver.classPosition : e.driver.position)
    return list.sort((a, b) => byNumber(pos(a), pos(b)) || byNumber(a.stats.bestTime, b.stats.bestTime))
  }
  return list.sort((a, b) => byNumber(a.stats.bestTime, b.stats.bestTime) || byNumber(a.driver.position, b.driver.position))
}

/** Tempo di gara al termine dell'ultimo giro: FinishTime se c'è, altrimenti dai giri. */
function raceElapsed(d: Driver): number | null {
  if (d.finishTime !== null) return d.finishTime
  let end: number | null = null
  for (const l of d.laps) {
    if (l.startEt !== null && l.time !== null) end = Math.max(end ?? 0, l.startEt + l.time)
  }
  return end
}

export type RaceGap =
  | { kind: 'leader' }
  | { kind: 'time'; seconds: number }
  | { kind: 'laps'; laps: number }
  | { kind: 'status'; status: 'DNF' | 'DQ' }
  | { kind: 'unknown' }

/** Distacco dal primo della classifica in gara. */
export function raceGap(entry: FieldEntry, leader: FieldEntry): RaceGap {
  const st = entry.driver.finishStatus
  if (st === 'DQ' || st === 'DNF') return { kind: 'status', status: st }
  if (entry === leader) return { kind: 'leader' }
  const laps = leader.driver.lapsCompleted - entry.driver.lapsCompleted
  if (laps > 0) return { kind: 'laps', laps }
  const a = raceElapsed(entry.driver)
  const b = raceElapsed(leader.driver)
  // Davanti al primo con gli stessi giri vuol dire una penalità non compresa nel tempo del file: meglio nessun numero.
  return a !== null && b !== null && a - b >= -0.0005 ? { kind: 'time', seconds: a - b } : { kind: 'unknown' }
}

/** Posizione e numero di partecipanti nella mia classe (per l'elenco delle sessioni). */
export function myPlacing(ms: MySession, playerName: string): { pos: number; of: number } | null {
  const list = standings(sessionField(ms.session, playerName), ms.type, ms.carClass)
  const idx = list.findIndex((e) => e.isMe)
  if (idx < 0 || list.length < 2) return null
  if (ms.type !== 'R' && ms.bestTime === null) return null
  return { pos: idx + 1, of: list.length }
}

/* ---------- piloti incontrati ---------- */

export interface Meeting {
  ms: MySession
  me: FieldEntry
  them: FieldEntry
  sameClass: boolean
  /** Posizione nella classifica di classe (o assoluta se le classi sono diverse). */
  myPos: number | null
  theirPos: number | null
}

export interface Rival {
  name: string
  /** In ordine cronologico. */
  meetings: Meeting[]
  last: number
  /** Auto usate, dalla più frequente. */
  cars: string[]
  /** Gare nella stessa classe in cui eravamo entrambi classificati. */
  races: number
  /** Di queste, quante volte sono arrivato davanti. */
  racesAhead: number
  /** Sessioni nella stessa classe con un tempo per entrambi. */
  laps: number
  /** Di queste, quante volte il mio giro migliore è stato più veloce. */
  lapsFaster: number
  /** Mediana di (mio giro migliore − suo), in secondi: negativo = sono più veloce. */
  lapGap: number | null
  /** Mediana di (mio passo − suo) nelle gare in cui entrambi hanno un passo. */
  paceGap: number | null
}

function positionIn(list: FieldEntry[], e: FieldEntry): number | null {
  const i = list.indexOf(e)
  return i < 0 ? null : i + 1
}

/** Tutti i piloti umani incontrati nelle mie sessioni, con i confronti diretti. */
export function buildRivals(mine: MySession[], playerName: string): Rival[] {
  const map = new Map<string, Meeting[]>()
  for (const ms of mine) {
    const field = sessionField(ms.session, playerName)
    const me = field.find((e) => e.isMe)
    if (!me) continue
    const overall = standings(field, ms.type, null)
    const myClass = standings(field, ms.type, ms.carClass)
    for (const them of field) {
      if (them.isMe || !them.isHuman) continue
      const sameClass = them.driver.carClass === ms.carClass
      const list = sameClass ? myClass : overall
      const m: Meeting = { ms, me, them, sameClass, myPos: positionIn(list, me), theirPos: positionIn(list, them) }
      const arr = map.get(them.name)
      if (arr) arr.push(m)
      else map.set(them.name, [m])
    }
  }

  const rivals: Rival[] = []
  for (const [name, meetings] of map) {
    const carCount = new Map<string, number>()
    for (const m of meetings) carCount.set(m.them.driver.carType, (carCount.get(m.them.driver.carType) ?? 0) + 1)

    const races = meetings.filter(
      (m) => m.sameClass && m.ms.type === 'R' && m.myPos !== null && m.theirPos !== null && m.me.driver.finishStatus !== 'DQ' && m.them.driver.finishStatus !== 'DQ'
    )
    const lapDuels = meetings.filter((m) => m.sameClass && m.me.stats.bestTime !== null && m.them.stats.bestTime !== null)
    const paceDuels = meetings.filter((m) => m.sameClass && m.ms.type === 'R' && m.me.stats.paceMean !== null && m.them.stats.paceMean !== null)

    rivals.push({
      name,
      meetings,
      last: meetings[meetings.length - 1].ms.date,
      cars: [...carCount.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c),
      races: races.length,
      racesAhead: races.filter((m) => (m.myPos as number) < (m.theirPos as number)).length,
      laps: lapDuels.length,
      lapsFaster: lapDuels.filter((m) => (m.me.stats.bestTime as number) < (m.them.stats.bestTime as number)).length,
      lapGap: median(lapDuels.map((m) => (m.me.stats.bestTime as number) - (m.them.stats.bestTime as number))),
      paceGap: median(paceDuels.map((m) => (m.me.stats.paceMean as number) - (m.them.stats.paceMean as number)))
    })
  }
  return rivals
}

/* ---------- classifica per pista ---------- */

export interface TrackRankRow {
  name: string
  time: number
  car: string
  date: number
  sessionId: string
  isMe: boolean
}

/**
 * Giro migliore di ogni pilota umano incontrato su questa pista con auto di questa classe,
 * più il mio (da tutte le mie sessioni, anche offline). Dal più veloce.
 */
export function trackRanking(mine: MySession[], track: string, carClass: string, playerName: string): TrackRankRow[] {
  const best = new Map<string, TrackRankRow>()
  const offer = (row: TrackRankRow): void => {
    const cur = best.get(row.name)
    if (!cur || row.time < cur.time) best.set(row.name, row)
  }
  for (const ms of mine) {
    if (ms.track !== track) continue
    for (const e of sessionField(ms.session, playerName)) {
      if (e.driver.carClass !== carClass || e.stats.bestTime === null) continue
      if (!e.isMe && !e.isHuman) continue
      offer({ name: e.name, time: e.stats.bestTime, car: e.driver.carType, date: ms.date, sessionId: ms.id, isMe: e.isMe })
    }
  }
  return [...best.values()].sort((a, b) => a.time - b.time)
}
