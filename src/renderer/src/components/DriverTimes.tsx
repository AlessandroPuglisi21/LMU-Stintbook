import { useMemo } from 'react'
import { isCleanLap, sectorOf, SECTORS, sessionPaceLabel, type MySession, type TimingColor } from '../lib/stats'
import type { FieldEntry } from '../lib/field'
import { classInfo } from '../lib/classes'
import { fmtLap, fmtSpeed, plural } from '../lib/format'
import type { Lap } from '../lib/types'
import { LapTimesChart, type LapPoint } from '../charts/LapTimesChart'
import { HeroLap } from './HeroLap'
import { Figure } from './Figure'
import { NumberPanel } from './NumberPanel'
import { Glow } from './Motion'
import { LapTime } from './Time'

interface Props {
  ms: MySession
  entry: FieldEntry
  /** Posizione nella sua classe e numero di piloti della classe. */
  pos: number | null
  of: number
}

/** Nota del giro: box, uscita, annullato, limiti della pista, IA. */
function lapNote(lap: Lap, strikes: Set<number>): string | null {
  const notes: string[] = []
  if (lap.pitIn) notes.push('ingresso box')
  if (lap.pitOut) notes.push('uscita box')
  if (lap.time === null) notes.push(lap.s1 !== null && lap.s2 !== null && lap.s3 !== null ? 'annullato' : 'senza tempo')
  if (strikes.has(lap.num)) notes.push('limiti della pista')
  if (lap.aiControlled) notes.push('guidato dall\u2019IA')
  return notes.length ? notes.join(', ') : null
}

/** Solo i tempi di un pilota in una sessione: niente confronti. */
export function DriverTimes({ ms, entry, pos, of }: Props) {
  const st = entry.stats
  const d = entry.driver
  const isRace = ms.type === 'R'
  const best = st.bestLap
  const color = classInfo(d.carClass).color
  const strikes = useMemo(() => new Set(st.trackLimits.map((t) => t.lap)), [st])
  const topSpeed = Math.max(0, ...d.laps.map((l) => l.topSpeed ?? 0)) || null

  const status = d.finishStatus === 'DNF' ? 'Ritiro' : d.finishStatus === 'DQ' ? 'Squalifica' : null
  const sectorColors: TimingColor[] = best ? SECTORS.map((i) => (sectorOf(best, i) !== null && sectorOf(best, i) === st.bestSectors[i] ? 'best' : 'none')) : []

  const points: LapPoint[] = d.laps.map((l) => ({
    num: l.num,
    time: l.time,
    clean: isCleanLap(l, st.bestTime),
    color: best && l.num === best.num ? 'best' : 'none',
    note: lapNote(l, strikes)
  }))

  return (
    <div className="flex flex-col gap-6">
      <div className="surface relative isolate overflow-hidden p-7">
        <Glow color={color} />
        <div className="mb-5 flex items-center gap-3">
          <NumberPanel number={d.carNumber} carClass={d.carClass} />
          <div className="min-w-0">
            <div className="display truncate text-[18px] font-semibold leading-tight">{d.carType}</div>
            <div className="truncate text-[12px] text-faint">
              {d.teamName ? `${d.teamName}, ` : ''}
              {classInfo(d.carClass).label}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-10">
          <HeroLap
            label="Giro migliore"
            time={st.bestTime}
            color="best"
            size={76}
            sectors={best ? SECTORS.map((i) => sectorOf(best, i)) : [null, null, null]}
            sectorColors={sectorColors}
            note={best ? `Al giro ${best.num} di ${d.laps.length}` : 'Nessun giro valido'}
          />
          <div className="grid grid-cols-3 gap-x-6 gap-y-5 pt-1">
            <Figure
              label={isRace ? 'Al traguardo' : 'Posizione'}
              value={status ?? (pos ? `P${pos}` : '—')}
              note={pos && of > 1 ? `su ${of} in ${classInfo(d.carClass).label}` : undefined}
            />
            <Figure label="Giro ideale" value={fmtLap(st.ideal)} note="migliori settori" />
            <Figure label={sessionPaceLabel(ms.type)} value={fmtLap(st.paceMean)} note={st.paceMean ? plural(st.cleanLaps.length, 'giro pulito', 'giri puliti') : 'servono 3 giri puliti'} />
            <Figure label="Costanza" value={st.consistency !== null ? `${st.consistency}/100` : '—'} />
            <Figure label="Giri" value={d.laps.length} note={plural(st.validLaps.length, 'con tempo', 'con tempo')} />
            {isRace ? (
              <Figure label="Soste" value={d.pitstops} note={d.gridPos ? `partenza P${d.classGridPos ?? d.gridPos}` : undefined} />
            ) : (
              <Figure label="Velocità massima" value={fmtSpeed(topSpeed)} />
            )}
          </div>
        </div>
      </div>

      {st.validLaps.length > 1 && (
        <div className="surface p-5">
          <LapTimesChart laps={points} pb={null} sessionBest={st.bestTime} />
        </div>
      )}

      <div className="-mx-3 max-h-[520px] overflow-y-auto">
        <table className="sheet">
          <thead className="sticky top-0 z-10 bg-ink-950">
            <tr>
              <th className="w-14 text-left">Giro</th>
              <th className="text-right">Tempo</th>
              <th className="text-right">S1</th>
              <th className="text-right">S2</th>
              <th className="text-right">S3</th>
              <th className="text-right">Vel. max</th>
              {isRace && <th className="text-right">Posizione</th>}
              <th className="text-left">Note</th>
            </tr>
          </thead>
          <tbody>
            {d.laps.map((l) => {
              const clean = isCleanLap(l, st.bestTime)
              const isBest = best?.num === l.num
              const note = lapNote(l, strikes)
              return (
                <tr key={l.num} className={clean || isBest ? '' : 'opacity-50'}>
                  <td className="num text-muted">{l.num}</td>
                  <td className="text-right">
                    <LapTime value={l.time} color={isBest ? 'best' : 'none'} className={isBest ? 'font-semibold' : ''} />
                  </td>
                  {SECTORS.map((i) => {
                    const v = sectorOf(l, i)
                    const top = v !== null && v === st.bestSectors[i]
                    return (
                      <td key={i} className="text-right">
                        <LapTime value={v} color={top ? 'best' : 'none'} className={top ? '' : 'text-muted'} />
                      </td>
                    )
                  })}
                  <td className="num text-right text-muted">{fmtSpeed(l.topSpeed)}</td>
                  {isRace && <td className="num text-right text-muted">{l.position ? `P${l.position}` : '—'}</td>}
                  <td className={`max-w-[220px] truncate text-[12px] ${strikes.has(l.num) ? 't-slower' : 'text-faint'}`}>{note}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="-mt-3 text-[12px] text-faint">In verde il giro migliore e i settori migliori. Attenuati i giri non puliti (primo giro, box, oltre il 107%).</p>
    </div>
  )
}
