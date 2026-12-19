/**
 * Confronto tra me e un altro pilota nella stessa sessione: giro per giro, settore per settore
 * e (in gara) distacco in pista. Puro: nessuna dipendenza dal browser.
 */
import { SECTORS, sectorOf, type SectorIndex } from './stats'
import type { FieldEntry } from './field'
import type { Driver, Lap } from './types'

export type Sectors3 = [number | null, number | null, number | null]

/** Quale giro mettere a confronto: il migliore, i migliori settori (ideale) o un giro preciso. */
export type LapChoice = 'best' | 'ideal' | `lap:${number}`

export interface PickedLap {
  choice: LapChoice
  label: string
  time: number | null
  sectors: Sectors3
  lapNum: number | null
}

const sectorsOf = (lap: Lap): Sectors3 => [lap.s1, lap.s2, lap.s3]
const hasAllSectors = (lap: Lap): boolean => lap.s1 !== null && lap.s2 !== null && lap.s3 !== null

/** Giri che si possono confrontare: hanno i tre settori (anche se annullati) e non sono guidati dall'IA. */
export function comparableLaps(e: FieldEntry): Lap[] {
  return e.driver.laps.filter((l) => hasAllSectors(l) && !l.aiControlled)
}

export function pickLap(e: FieldEntry, choice: LapChoice): PickedLap | null {
  if (choice === 'best') {
    const lap = e.stats.bestLap
    if (!lap) return null
    return { choice, label: `Giro migliore (${lap.num}°)`, time: lap.time, sectors: sectorsOf(lap), lapNum: lap.num }
  }
  if (choice === 'ideal') {
    const s = e.stats.bestSectors
    if (s.some((v) => v === null)) return null
    return { choice, label: 'Giro ideale', time: e.stats.ideal, sectors: [...s] as Sectors3, lapNum: null }
  }
  const num = Number(choice.slice(4))
  const lap = e.driver.laps.find((l) => l.num === num)
  if (!lap || !hasAllSectors(lap)) return null
  const time = lap.time ?? (lap.s1 as number) + (lap.s2 as number) + (lap.s3 as number)
  return { choice, label: `Giro ${num}`, time, sectors: sectorsOf(lap), lapNum: num }
}

export interface SectorDuel {
  /** me − lui per S1, S2, S3: negativo = guadagno. */
  sectors: Sectors3
  total: number | null
}

export function duelOf(mine: PickedLap, theirs: PickedLap): SectorDuel {
  const sectors = SECTORS.map((i) => {
    const a = mine.sectors[i]
    const b = theirs.sectors[i]
    return a !== null && b !== null ? a - b : null
  }) as Sectors3
  const total = mine.time !== null && theirs.time !== null ? mine.time - theirs.time : null
  return { sectors, total }
}

const secs = (v: number): string => `${Math.abs(v).toFixed(3).replace('.', ',')} s`

/** Frase di sintesi: dove guadagno, dove perdo, totale. Forme neutre. */
export function duelSentence(d: SectorDuel, name: string, average = false): string {
  const gains = SECTORS.filter((i) => (d.sectors[i] ?? 0) < -0.0005)
  const losses = SECTORS.filter((i) => (d.sectors[i] ?? 0) > 0.0005)
  const list = (idx: SectorIndex[]): string => {
    const p = idx.map((i) => `${secs(d.sectors[i] as number)} nel Settore ${i + 1}`)
    return p.length > 1 ? `${p.slice(0, -1).join(', ')} e ${p[p.length - 1]}` : p[0]
  }
  const parts: string[] = []
  if (gains.length) parts.push(`guadagni ${list(gains)}`)
  if (losses.length) parts.push(`perdi ${list(losses)}`)
  const lead = average ? `In media, rispetto a ${name},` : `Rispetto a ${name}`
  let out = parts.length ? `${lead} ${parts.join(', ma ')}.` : `Settori identici a quelli di ${name}.`
  if (d.total !== null) {
    out +=
      Math.abs(d.total) < 0.0005
        ? average
          ? ' Sul giro siete pari.'
          : ' In totale siete pari.'
        : d.total < 0
          ? ` ${average ? 'Sul giro guadagni' : 'In totale guadagni'} ${secs(d.total)}.`
          : ` ${average ? 'Sul giro perdi' : 'In totale perdi'} ${secs(d.total)}.`
  }
  return out
}

/* ---------- giro per giro ---------- */

export interface DuelRow {
  num: number
  mine: Lap | null
  theirs: Lap | null
  /** me − lui sul tempo del giro. */
  lapDelta: number | null
  sectorDeltas: Sectors3
  /** Solo gara: secondi di vantaggio a fine giro (positivo = sono davanti). */
  gap: number | null
}

/** Tempo di sessione alla fine di ogni giro: inizio + tempo, oppure l'inizio del giro dopo. */
export function lapEnds(d: Driver): Map<number, number> {
  const out = new Map<number, number>()
  d.laps.forEach((l, i) => {
    const next = d.laps[i + 1]
    const end = l.startEt !== null && l.time !== null ? l.startEt + l.time : (next?.startEt ?? null)
    if (end !== null) out.set(l.num, end)
  })
  return out
}

export function duelRows(me: FieldEntry, them: FieldEntry, isRace: boolean): DuelRow[] {
  const mineBy = new Map(me.driver.laps.map((l) => [l.num, l]))
  const theirsBy = new Map(them.driver.laps.map((l) => [l.num, l]))
  const myEnds = isRace ? lapEnds(me.driver) : null
  const theirEnds = isRace ? lapEnds(them.driver) : null
  const nums = [...new Set([...mineBy.keys(), ...theirsBy.keys()])].sort((a, b) => a - b)
  return nums.map((num) => {
    const a = mineBy.get(num) ?? null
    const b = theirsBy.get(num) ?? null
    const lapDelta = a?.time != null && b?.time != null ? a.time - b.time : null
    const sectorDeltas = SECTORS.map((i) => {
      const x = a ? sectorOf(a, i) : null
      const y = b ? sectorOf(b, i) : null
      return x !== null && y !== null ? x - y : null
    }) as Sectors3
    const e1 = myEnds?.get(num)
    const e2 = theirEnds?.get(num)
    return { num, mine: a, theirs: b, lapDelta, sectorDeltas, gap: e1 !== undefined && e2 !== undefined ? e2 - e1 : null }
  })
}

/* ---------- sintesi su tutti i giri ---------- */

export interface DuelSummary {
  /** Giri puliti per entrambi, con lo stesso numero. */
  common: number
  meFaster: number
  themFaster: number
  /** Media di (me − lui) sui giri in comune: giro e settori. */
  mean: SectorDuel
}

const avg = (v: number[]): number | null => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)

export function duelSummary(rows: DuelRow[], me: FieldEntry, them: FieldEntry): DuelSummary {
  const myClean = new Set(me.stats.cleanLaps.map((l) => l.num))
  const theirClean = new Set(them.stats.cleanLaps.map((l) => l.num))
  const common = rows.filter((r) => r.lapDelta !== null && myClean.has(r.num) && theirClean.has(r.num))
  const deltas = common.map((r) => r.lapDelta as number)
  return {
    common: common.length,
    meFaster: deltas.filter((d) => d < -0.0005).length,
    themFaster: deltas.filter((d) => d > 0.0005).length,
    mean: {
      total: avg(deltas),
      sectors: SECTORS.map((i) => avg(common.map((r) => r.sectorDeltas[i]).filter((v): v is number => v !== null))) as Sectors3
    }
  }
}
