/**
 * Verifica del parser su tutti i file reali, con lo stesso codice dell'app.
 * Uso: npm run check-parser [-- "percorso\\cartella"]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { DOMParser } from '@xmldom/xmldom'
import { parseResultFile, type XDocument } from '../src/renderer/src/lib/parser'
import {
  buildCombos,
  buildMySessions,
  identifyPlayer,
  isTimed,
  recentRecords,
  totals,
  improvementReport
} from '../src/renderer/src/lib/stats'
import { fmtDate, fmtDelta, fmtDuration, fmtKm, fmtLap } from '../src/renderer/src/lib/format'
import { classLabel } from '../src/renderer/src/lib/classes'
import { buildRivals, myPlacing, sessionField, trackRanking } from '../src/renderer/src/lib/field'
import type { IgnoredFile, Session } from '../src/renderer/src/lib/types'
import { trackMap } from '../src/renderer/src/lib/trackmaps'
import { duelOf, duelRows, duelSentence, pickLap } from '../src/renderer/src/lib/duel'

// Cartella: argomento, variabile LMU_RESULTS o il percorso di Steam predefinito.
const folder =
  process.argv[2] ?? process.env.LMU_RESULTS ?? 'C:\\Program Files (x86)\\Steam\\steamapps\\common\\Le Mans Ultimate\\UserData\\Log\\Results'
const parseXml = (text: string): XDocument =>
  new DOMParser().parseFromString(text, 'text/xml') as unknown as XDocument

const t0 = performance.now()
const names = readdirSync(folder).filter((n) => /\.xml$/i.test(n) && !/^BatchTemplate/i.test(n))
const sessions: Session[] = []
const ignored: IgnoredFile[] = []
for (const name of names) {
  const path = join(folder, name)
  const res = parseResultFile(name, readFileSync(path, 'utf8'), parseXml, statSync(path).mtimeMs)
  if (res.ok) sessions.push(res.session)
  else ignored.push({ fileName: name, reason: res.reason })
}
const parseMs = performance.now() - t0

const player = identifyPlayer(sessions)
if (!player) throw new Error('Pilota non identificato')
const { mine, ignored: notMine } = buildMySessions(sessions, player)
ignored.push(...notMine)
const combos = buildCombos(mine)

const line = (s = ''): void => console.log(s)
const count = <T>(items: T[], key: (t: T) => string): Map<string, number> => {
  const m = new Map<string, number>()
  for (const i of items) m.set(key(i), (m.get(key(i)) ?? 0) + 1)
  return new Map([...m.entries()].sort((a, b) => b[1] - a[1]))
}

line(`Cartella: ${folder}`)
line(`File XML: ${names.length}  letti in ${parseMs.toFixed(0)} ms  (sessioni valide ${sessions.length})`)
line(`Pilota identificato: ${player}`)
line()
line('Sessioni per tipo (mie, con giri):')
for (const [k, v] of count(mine, (s) => s.type)) line(`  ${k}: ${v}`)
line()
line('Piste:')
for (const [k, v] of count(mine, (s) => s.track)) line(`  ${v.toString().padStart(3)}  ${k}`)
line()
line('Auto:')
for (const [k, v] of count(mine, (s) => `${s.car} [${classLabel(s.carClass)}]`)) line(`  ${v.toString().padStart(3)}  ${k}`)
line()
const tot = totals(mine)
line(`Giri totali: ${tot.laps}  (validi ${tot.validLaps})   km: ${fmtKm(tot.km)}   in pista: ${fmtDuration(tot.hours * 3600)}`)
line()

line('Giro migliore per pista + auto:')
const rows = [...combos.values()].sort((a, b) => a.track.localeCompare(b.track) || a.car.localeCompare(b.car))
for (const c of rows) {
  const b = c.bestLap
  const sec = c.bestSectors.map((s) => fmtLap(s?.time)).join(' / ')
  line(
    `  ${c.track.slice(0, 32).padEnd(32)} ${c.car.slice(0, 30).padEnd(30)} ${fmtLap(b?.time).padStart(9)}  ideale ${fmtLap(c.ideal).padStart(9)}  settori ${sec}  ${b ? fmtDate(b.date) + ' ' + b.type : ''}`
  )
}
line()

// Controlli di plausibilità
let sumChecked = 0
let sumBad = 0
let missingSectors = 0
const weird: string[] = []
for (const ms of mine) {
  for (const lap of ms.validLaps) {
    if (lap.s1 !== null && lap.s2 !== null && lap.s3 !== null) {
      sumChecked++
      const diff = Math.abs(lap.s1 + lap.s2 + lap.s3 - lap.time)
      if (diff > 0.01) {
        sumBad++
        if (weird.length < 8) weird.push(`  ${ms.id} giro ${lap.num}: ${fmtLap(lap.time)} vs somma settori ${fmtDelta(lap.s1 + lap.s2 + lap.s3 - lap.time)}`)
      }
    } else missingSectors++
    if (lap.time < 60 || lap.time > 600) weird.push(`  ${ms.id} giro ${lap.num}: tempo sospetto ${fmtLap(lap.time)}`)
  }
}
line(`Controllo settori: ${sumChecked} giri validi con 3 settori, ${sumBad} con somma diversa dal tempo (>10 ms), ${missingSectors} senza tutti i settori`)
for (const w of weird) line(w)
const pitLaps = mine.reduce((a, s) => a + s.laps.filter((l) => l.pitIn).length, 0)
const outLaps = mine.reduce((a, s) => a + s.laps.filter((l) => l.pitOut).length, 0)
const aiLaps = mine.reduce((a, s) => a + s.laps.filter((l) => l.aiControlled).length, 0)
const clean = mine.reduce((a, s) => a + s.cleanLaps.length, 0)
const timedAll = mine.reduce((a, s) => a + s.laps.filter(isTimed).length, 0)
line(`Giri box: ingresso ${pitLaps}, uscita ${outLaps}; giri IA ${aiLaps}; giri puliti ${clean} su ${timedAll} con tempo`)
const strikes = mine.reduce((a, s) => a + s.trackLimitStrikes.length, 0)
line(`Track limits con conseguenze: ${strikes}; penalità: ${mine.reduce((a, s) => a + s.penalties.length, 0)}; contatti: ${mine.reduce((a, s) => a + s.contacts, 0)}`)
line()

line('Passo gara (sessioni R con almeno 3 giri puliti):')
for (const ms of mine.filter((m) => m.type === 'R' && m.paceMean !== null)) {
  line(
    `  ${fmtDate(ms.date)} ${ms.track.slice(0, 28).padEnd(28)} ${ms.car.slice(0, 24).padEnd(24)} media ${fmtLap(ms.paceMean)} mediana ${fmtLap(ms.paceMedian)} dev ${ms.stdev?.toFixed(3)} costanza ${ms.consistency}`
  )
}
line()

line('Record recenti:')
for (const r of recentRecords(combos, 6)) {
  line(`  ${fmtDate(r.session.date)} ${r.session.track} / ${r.session.car}: ${fmtLap(r.time)} (${fmtDelta(-r.improvement)})`)
}
line()
const top = [...combos.values()].sort((a, b) => b.sessions.length - a.sessions.length)[0]
if (top) {
  line(`Dove migliorare (${top.track} / ${top.car}, ${top.sessions.length} sessioni):`)
  for (const m of improvementReport(top).messages) line(`  ${m}`)
  line()
}

// Altri piloti: classifiche di sessione, confronti diretti, classifica per pista
const fieldSizes = mine.map((m) => sessionField(m.session, player).length)
const humans = mine.reduce((a, m) => a + sessionField(m.session, player).filter((e) => e.isHuman && !e.isMe).length, 0)
line(`Altri piloti: ${fieldSizes.reduce((a, b) => a + b, 0) - mine.length} presenze (${humans} umani), fino a ${Math.max(...fieldSizes)} per sessione`)
const rivals = buildRivals(mine, player).sort((a, b) => b.meetings.length - a.meetings.length)
line(`Piloti umani incontrati: ${rivals.length}`)
for (const r of rivals.slice(0, 5)) {
  line(`  ${r.name.padEnd(24)} ${r.meetings.length} sessioni, davanti in gara ${r.racesAhead}/${r.races}, più veloce sul giro ${r.lapsFaster}/${r.laps}, distacco tipico ${fmtDelta(r.lapGap)}`)
}
const lastRace = [...mine].reverse().find((m) => m.type === 'R' && myPlacing(m, player))
if (lastRace) {
  const p = myPlacing(lastRace, player)
  line(`Ultima gara con avversari: ${fmtDate(lastRace.date)} ${lastRace.track}, P${p?.pos} su ${p?.of} in classe`)
}
if (top) {
  const rank = trackRanking(mine, top.track, top.carClass, player)
  const idx = rank.findIndex((r) => r.isMe)
  line(`Classifica piloti a ${top.track} (${classLabel(top.carClass)}): ${idx + 1}° su ${rank.length}, primo ${rank[0]?.name} ${fmtLap(rank[0]?.time)}`)
}
line()

// Confronto giro per giro con il pilota più vicino nell'ultima gara con avversari
if (lastRace) {
  const field = sessionField(lastRace.session, player)
  const me = field.find((e) => e.isMe)
  const rivalsInClass = field.filter((e) => !e.isMe && e.driver.carClass === lastRace.carClass && e.stats.bestTime !== null)
  const them = rivalsInClass.sort((a, b) => Math.abs((a.stats.bestTime as number) - (me?.stats.bestTime ?? 0)) - Math.abs((b.stats.bestTime as number) - (me?.stats.bestTime ?? 0)))[0]
  if (me && them) {
    const rows = duelRows(me, them, true)
    const a = pickLap(me, 'best')
    const b = pickLap(them, 'best')
    line(`Confronto con ${them.name} (${lastRace.track}): ${rows.length} giri, distacco finale ${fmtDelta(rows.filter((r) => r.gap !== null).at(-1)?.gap ?? null)}`)
    if (a && b) line(`  ${duelSentence(duelOf(a, b), them.name)}`)
    line()
  }
}

// Mappe dei tracciati: ogni pista guidata deve avere un contorno, con lunghezza vicina a TrackLength
const tracksSeen = new Map<string, { venue: string; length: number }>()
for (const m of mine) tracksSeen.set(m.track, { venue: m.session.trackVenue, length: m.session.trackLength })
line(`Mappe dei tracciati (${tracksSeen.size} piste):`)
for (const [course, t] of tracksSeen) {
  const map = trackMap(t.venue, course, t.length)
  const diff = map ? Math.round(map.length - t.length) : 0
  const note = !map ? 'MANCA' : Math.abs(diff) / t.length > 0.06 ? `variante lontana (${diff > 0 ? '+' : ''}${diff} m)` : 'ok'
  line(`  ${course.slice(0, 34).padEnd(34)} ${String(Math.round(t.length)).padStart(6)} m  ${map ? `${map.name || 'senza nome'} ${map.length} m` : ''}  ${note}`)
}
line()

line(`File scartati (${ignored.length}):`)
for (const i of ignored) line(`  ${i.fileName}: ${i.reason}`)
