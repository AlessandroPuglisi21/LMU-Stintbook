/**
 * Parser dei file XML dei risultati (rFactor2 / LMU).
 * Funzioni pure: ricevono una funzione di parsing XML, così lo stesso codice gira
 * nel renderer (DOMParser) e nello script Node (@xmldom/xmldom).
 */
import type {
  Driver,
  IncidentEvent,
  Lap,
  ParseResult,
  PenaltyEvent,
  Session,
  SessionType,
  TrackLimitEvent,
  TyreWear
} from './types'

/* Interfacce DOM minime, compatibili sia con il DOM del browser sia con xmldom. */
export interface XNode {
  nodeType: number
  nodeName: string
  textContent: string | null
  childNodes: XNodeList
}
export interface XNodeList {
  length: number
  item(index: number): XNode | null
}
export interface XElement extends XNode {
  getAttribute(name: string): string | null
}
export interface XElementList {
  length: number
  item(index: number): XElement | null
}
export interface XDocument {
  documentElement: XElement | null
  getElementsByTagName(name: string): XElementList
}
export type XmlParseFn = (text: string) => XDocument

const ELEMENT_NODE = 1
const SESSION_TAG = /^(Practice\d*|Qualify\d*|Race\d*|Warmup\d*)$/

/* ---------- helper ---------- */

function childElements(el: XNode): XElement[] {
  const out: XElement[] = []
  const nodes = el.childNodes
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes.item(i)
    if (n && n.nodeType === ELEMENT_NODE) out.push(n as XElement)
  }
  return out
}

/** Mappa tag → primo figlio diretto con quel tag. */
function childMap(el: XNode): Map<string, XElement> {
  const map = new Map<string, XElement>()
  for (const c of childElements(el)) if (!map.has(c.nodeName)) map.set(c.nodeName, c)
  return map
}

function text(map: Map<string, XElement>, tag: string): string {
  return (map.get(tag)?.textContent ?? '').trim()
}

/** Numero o null se mancante/non numerico (es. "--.----"). */
export function num(value: string | null | undefined): number | null {
  if (value == null) return null
  const s = value.trim()
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

function positiveNum(value: string | null | undefined): number | null {
  const n = num(value)
  return n !== null && n > 0 ? n : null
}

function int(value: string | null | undefined): number | null {
  const n = num(value)
  return n === null ? null : Math.trunc(n)
}

/** "0,Medium" → "Medium"; "15,N/A" → null. */
export function compoundName(value: string | null): string | null {
  if (!value) return null
  const name = value.includes(',') ? value.slice(value.indexOf(',') + 1) : value
  const trimmed = name.trim()
  return trimmed && trimmed !== 'N/A' ? trimmed : null
}

export function sessionTypeFromTag(tag: string, fileName: string): SessionType | null {
  if (tag.startsWith('Practice')) return 'P'
  if (tag.startsWith('Qualify')) return 'Q'
  if (tag.startsWith('Race')) return 'R'
  if (tag.startsWith('Warmup')) return 'W'
  const m = /([PQRW])\d*\.xml$/i.exec(fileName)
  return m ? (m[1].toUpperCase() as SessionType) : null
}

/* ---------- giri ---------- */

function parseLap(el: XElement): Lap {
  const a = (n: string): string | null => el.getAttribute(n)
  const fl = num(a('twfl'))
  const fr = num(a('twfr'))
  const rl = num(a('twrl'))
  const rr = num(a('twrr'))
  const wear: TyreWear | null =
    fl !== null && fr !== null && rl !== null && rr !== null ? { fl, fr, rl, rr } : null
  return {
    num: int(a('num')) ?? 0,
    position: int(a('p')),
    startEt: num(a('et')),
    time: positiveNum(el.textContent),
    s1: positiveNum(a('s1')),
    s2: positiveNum(a('s2')),
    s3: positiveNum(a('s3')),
    topSpeed: positiveNum(a('topspeed')),
    fuel: num(a('fuel')),
    fuelUsed: num(a('fuelUsed')),
    ve: num(a('ve')),
    veUsed: num(a('veUsed')),
    wear,
    frontCompound: compoundName(a('fcompound')),
    rearCompound: compoundName(a('rcompound')),
    pitIn: a('pit') === '1',
    pitOut: false,
    aiControlled: false
  }
}

/** Intervalli di giri guidati dall'IA, da <ControlAndAids startLap endLap>AIControl,...</ControlAndAids>. */
function aiLapRanges(driverEl: XElement): Array<[number, number]> {
  const ranges: Array<[number, number]> = []
  for (const c of childElements(driverEl)) {
    if (c.nodeName !== 'ControlAndAids') continue
    const t = (c.textContent ?? '').trim()
    if (!t.startsWith('AIControl')) continue
    const s = int(c.getAttribute('startLap'))
    const e = int(c.getAttribute('endLap'))
    if (s !== null && e !== null) ranges.push([s, e])
  }
  return ranges
}

function parseDriver(el: XElement): Driver {
  const m = childMap(el)
  const laps = childElements(el)
    .filter((c) => c.nodeName === 'Lap')
    .map(parseLap)
    .sort((a, b) => a.num - b.num)

  const ai = aiLapRanges(el)
  for (let i = 0; i < laps.length; i++) {
    const lap = laps[i]
    const prev = i > 0 ? laps[i - 1] : null
    lap.pitOut = prev !== null && prev.pitIn && prev.num === lap.num - 1
    lap.aiControlled = ai.some(([s, e]) => lap.num >= s && lap.num <= e)
  }

  return {
    name: text(m, 'Name'),
    isPlayer: text(m, 'isPlayer') === '1',
    connected: text(m, 'Connected') === '1',
    carType: text(m, 'CarType') || text(m, 'VehName') || 'Auto sconosciuta',
    carClass: text(m, 'CarClass') || 'N/D',
    vehName: text(m, 'VehName'),
    carNumber: text(m, 'CarNumber'),
    teamName: text(m, 'TeamName'),
    category: text(m, 'Category'),
    position: int(text(m, 'Position')),
    classPosition: int(text(m, 'ClassPosition')),
    gridPos: int(text(m, 'GridPos')),
    classGridPos: int(text(m, 'ClassGridPos')),
    lapsCompleted: int(text(m, 'Laps')) ?? 0,
    pitstops: int(text(m, 'Pitstops')) ?? 0,
    finishStatus: text(m, 'FinishStatus'),
    dnfReason: text(m, 'DNFReason') || null,
    bestLapTime: positiveNum(text(m, 'BestLapTime')),
    finishTime: positiveNum(text(m, 'FinishTime')),
    laps
  }
}

/* ---------- eventi dello stream ---------- */

interface StreamEvents {
  trackLimits: TrackLimitEvent[]
  penalties: PenaltyEvent[]
  incidents: IncidentEvent[]
}

const INCIDENT_RE = /^(.+?)\(\d+\) reported contact \([\d.]+\) with (another vehicle )?/

function parseStream(stream: XElement | undefined, driverNames: string[]): StreamEvents {
  const out: StreamEvents = { trackLimits: [], penalties: [], incidents: [] }
  if (!stream) return out
  // Nomi più lunghi prima, per non confondere "Mario Rossi" con "Mario Rossi Jr".
  const names = [...driverNames].sort((a, b) => b.length - a.length)
  for (const ev of childElements(stream)) {
    const tag = ev.nodeName
    if (tag === 'TrackLimits') {
      const lap = int(ev.getAttribute('Lap'))
      out.trackLimits.push({
        driver: ev.getAttribute('Driver') ?? '',
        lap: lap === null ? 0 : lap + 1,
        resolution: (ev.textContent ?? '').trim(),
        points: num(ev.getAttribute('CurrentPoints')),
        et: num(ev.getAttribute('et'))
      })
    } else if (tag === 'Penalty') {
      const t = (ev.textContent ?? '').trim()
      const attrDriver = ev.getAttribute('Driver')
      const driver = attrDriver ?? names.find((n) => t.startsWith(n)) ?? null
      out.penalties.push({ driver, text: t, et: num(ev.getAttribute('et')) })
    } else if (tag === 'Incident') {
      const t = (ev.textContent ?? '').trim()
      const m = INCIDENT_RE.exec(t)
      if (m) {
        out.incidents.push({
          driver: m[1].trim(),
          text: t,
          withVehicle: Boolean(m[2]),
          et: num(ev.getAttribute('et'))
        })
      }
    }
  }
  return out
}

/* ---------- sessione ---------- */

/**
 * Converte il testo di un file dei risultati in una Session.
 * Non lancia mai eccezioni: in caso di problemi ritorna { ok: false, reason }.
 */
export function parseResultFile(
  fileName: string,
  xmlText: string,
  parseXml: XmlParseFn,
  mtimeMs = 0
): ParseResult {
  if (!xmlText || !xmlText.trim()) return { ok: false, reason: 'File vuoto' }
  if (!xmlText.includes('</rFactorXML>')) {
    return { ok: false, reason: 'File troncato (sessione non chiusa, forse il gioco si è chiuso)' }
  }

  let doc: XDocument
  try {
    doc = parseXml(xmlText)
  } catch (err) {
    return { ok: false, reason: `XML non valido: ${(err as Error).message.split('\n')[0]}` }
  }
  if (doc.getElementsByTagName('parsererror').length > 0) {
    return { ok: false, reason: 'XML non valido' }
  }

  try {
    const rr = doc.getElementsByTagName('RaceResults').item(0)
    if (!rr) return { ok: false, reason: 'Manca il blocco RaceResults' }
    const head = childMap(rr)

    const sessionEl = childElements(rr).find((c) => SESSION_TAG.test(c.nodeName))
    if (!sessionEl) return { ok: false, reason: 'Nessuna sessione nel file' }
    const type = sessionTypeFromTag(sessionEl.nodeName, fileName)
    if (!type) return { ok: false, reason: `Tipo di sessione sconosciuto (${sessionEl.nodeName})` }

    const sm = childMap(sessionEl)
    const drivers = childElements(sessionEl)
      .filter((c) => c.nodeName === 'Driver')
      .map(parseDriver)
      .filter((d) => d.name)
    if (drivers.length === 0) return { ok: false, reason: 'Nessun pilota nel file' }

    const events = parseStream(
      sm.get('Stream'),
      drivers.map((d) => d.name)
    )

    const dateTime = int(text(sm, 'DateTime')) ?? int(text(head, 'DateTime')) ?? Math.floor(mtimeMs / 1000)
    const course = text(head, 'TrackCourse') || text(head, 'TrackVenue') || 'Pista sconosciuta'

    const session: Session = {
      id: fileName,
      fileName,
      mtimeMs,
      type,
      sessionTag: sessionEl.nodeName,
      setting: text(head, 'Setting'),
      serverName: text(head, 'ServerName') || null,
      dateTime,
      timeString: text(sm, 'TimeString') || text(head, 'TimeString'),
      trackVenue: text(head, 'TrackVenue') || course,
      trackCourse: course,
      trackEvent: text(head, 'TrackEvent'),
      trackLength: num(text(head, 'TrackLength')) ?? 0,
      gameVersion: text(head, 'GameVersion'),
      minutes: int(text(sm, 'Minutes')) ?? int(text(head, 'RaceTime')),
      raceLaps: (() => {
        const l = int(text(sm, 'Laps'))
        return l !== null && l > 0 && l < 100000 ? l : null
      })(),
      damageMult: num(text(head, 'DamageMult')),
      fuelMult: num(text(head, 'FuelMult')),
      tireMult: num(text(head, 'TireMult')),
      mechFailRate: num(text(head, 'MechFailRate')),
      drivers,
      ...events
    }
    return { ok: true, session }
  } catch (err) {
    return { ok: false, reason: `Errore di lettura: ${(err as Error).message}` }
  }
}
