/** Formattazione di tempi, delta, date e numeri (in italiano). */
import type { SessionType } from './types'

/** 98.298 → "1:38.298"; sotto il minuto "58.298". */
export function fmtLap(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec) || sec <= 0) return '—'
  const totalMs = Math.round(sec * 1000)
  const m = Math.floor(totalMs / 60000)
  const s = Math.floor((totalMs % 60000) / 1000)
  const ms = totalMs % 1000
  const tail = `${String(s).padStart(m > 0 ? 2 : 1, '0')}.${String(ms).padStart(3, '0')}`
  return m > 0 ? `${m}:${tail}` : tail
}

/** Settori: stesso formato del giro. */
export const fmtSector = fmtLap

/** 0.412 → "+0.412", -0.12 → "-0.120". Oltre il minuto usa m:ss.mmm. */
export function fmtDelta(sec: number | null | undefined, digits = 3): string {
  if (sec == null || !Number.isFinite(sec)) return '—'
  const abs = Math.abs(sec)
  const sign = sec > 0.0005 ? '+' : sec < -0.0005 ? '-' : '±'
  const body = abs >= 60 ? fmtLap(abs) : abs.toFixed(digits)
  return `${sign}${body}`
}

const dateFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' })
const dateShortFmt = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short' })
const timeFmt = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit' })
const longFmt = new Intl.DateTimeFormat('it-IT', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit'
})

export function fmtDate(ms: number): string {
  return dateFmt.format(ms)
}
export function fmtDateShort(ms: number): string {
  return dateShortFmt.format(ms)
}
export function fmtTime(ms: number): string {
  return timeFmt.format(ms)
}

/**
 * Etichette per l'asse X di una serie di sessioni: la data breve, con l'ora
 * se nella serie c'è un'altra sessione nello stesso giorno.
 */
export function sessionTickFormatter(dates: number[]): (i: number) => string {
  const dayCount = new Map<string, number>()
  const days = dates.map((d) => dateShortFmt.format(d))
  for (const d of days) dayCount.set(d, (dayCount.get(d) ?? 0) + 1)
  return (i) => {
    const day = days[i]
    if (day === undefined) return ''
    return (dayCount.get(day) ?? 0) > 1 ? `${day} ${timeFmt.format(dates[i])}` : day
  }
}
export function fmtDateTime(ms: number): string {
  return `${dateFmt.format(ms)}, ${timeFmt.format(ms)}`
}
export function fmtDateLong(ms: number): string {
  const s = longFmt.format(ms)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** "oggi", "ieri", "3 giorni fa", altrimenti la data. */
export function fmtRelative(ms: number, now = Date.now()): string {
  const day = 86400000
  const startOf = (t: number): number => new Date(t).setHours(0, 0, 0, 0)
  const diff = Math.round((startOf(now) - startOf(ms)) / day)
  if (diff === 0) return 'oggi'
  if (diff === 1) return 'ieri'
  if (diff > 1 && diff < 7) return `${diff} giorni fa`
  return fmtDate(ms)
}

/** Secondi → "1 h 05 min" / "12 min". */
export function fmtDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0 min'
  const totalMin = Math.round(sec / 60)
  const h = Math.floor(totalMin / 60)
  const m = totalMin % 60
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`
}

const intFmt = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 0 })
const oneFmt = new Intl.NumberFormat('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

export function fmtInt(n: number): string {
  return intFmt.format(n)
}
export function fmtOne(n: number): string {
  return oneFmt.format(n)
}
export function fmtKm(km: number): string {
  return `${km >= 100 ? intFmt.format(km) : oneFmt.format(km)} km`
}

/** Frazione 0-1 → "2,7%". */
export function fmtPct(frac: number | null | undefined, digits = 1): string {
  if (frac == null || !Number.isFinite(frac)) return '—'
  return `${(frac * 100).toFixed(digits).replace('.', ',')}%`
}

export function fmtSpeed(kmh: number | null | undefined): string {
  if (kmh == null) return '—'
  return `${kmh.toFixed(1)}`
}

export function fmtLength(m: number): string {
  return `${(m / 1000).toFixed(3).replace('.', ',')} km`
}

export const SESSION_TYPE_LABEL: Record<SessionType, string> = {
  P: 'Prove',
  Q: 'Qualifica',
  R: 'Gara',
  W: 'Warmup'
}

export function plural(n: number, one: string, many: string): string {
  return `${fmtInt(n)} ${n === 1 ? one : many}`
}
