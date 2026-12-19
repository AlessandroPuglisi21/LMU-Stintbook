import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { useData } from '../store/data'
import { recentRecords, sectorOf, SECTORS, sectorColor, sessionPaceLabel, totals, trackSummaries, type MySession } from '../lib/stats'
import { fmtDate, fmtDelta, fmtDuration, fmtInt, fmtKm, fmtRelative, plural, SESSION_TYPE_LABEL } from '../lib/format'
import { sessionPath, trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { Figure } from '../components/Figure'
import { HeroLap } from '../components/HeroLap'
import { TypeLabel } from '../components/Badges'
import { Delta, LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'

function LastSession({ ms }: { ms: MySession }) {
  const combo = useData((s) => s.combos.get(ms.key))
  const pb = combo?.bestLap?.time ?? null
  const isPb = combo?.bestLap?.sessionId === ms.id
  const best = ms.bestLap
  const sectors = best ? SECTORS.map((i) => sectorOf(best, i)) : [null, null, null]
  const colors = best ? SECTORS.map((i) => sectorColor(best, null, i, ms, combo)) : []
  const note = ms.bestTime === null ? 'Nessun giro valido' : isPb ? 'Nuovo record personale' : pb !== null ? `${fmtDelta(ms.bestTime - pb)} dal tuo record` : null

  return (
    <section className="grid grid-cols-[minmax(0,1fr)_minmax(0,340px)] items-end gap-12">
      <div>
        <Link to={sessionPath(ms.id)} className="group block">
          <div className="text-[14px] text-fg">
            <span className="text-muted">Ultima sessione, {fmtRelative(ms.date)}:</span>{' '}
            <span className="group-hover:underline group-hover:underline-offset-4">
              {SESSION_TYPE_LABEL[ms.type]} a {ms.track}
            </span>
          </div>
        </Link>
        <div className="mt-6">
          <HeroLap label={`Giro migliore con ${ms.car}`} time={ms.bestTime} color={isPb ? 'pb' : 'none'} sectors={sectors} sectorColors={colors} note={note} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 pb-1">
        <Figure label="Giri" value={ms.laps.length} note={`${ms.validLaps.length} con tempo, ${ms.cleanLaps.length} puliti`} />
        <Figure label="In pista" value={fmtDuration(ms.driveSeconds)} note={fmtKm(ms.km)} />
        <Figure label={sessionPaceLabel(ms.type)} value={<LapTime value={ms.paceMean} />} note={ms.paceMean === null ? 'Servono 3 giri puliti' : undefined} />
        <Figure label="Costanza" value={ms.consistency !== null ? `${ms.consistency}/100` : '—'} note={ms.stdev !== null ? `±${ms.stdev.toFixed(3)} s` : undefined} />
      </div>
    </section>
  )
}

export default function Home() {
  const mine = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
  const navigate = useNavigate()

  const tot = useMemo(() => totals(mine), [mine])
  const recent = useMemo(() => [...mine].reverse().slice(0, 8), [mine])
  const records = useMemo(() => recentRecords(combos, 6), [combos])
  const tracks = useMemo(() => trackSummaries(mine).slice(0, 5), [mine])

  if (mine.length === 0) {
    return (
      <Page title="Panoramica">
        <EmptyState title="Ancora nessuna sessione con giri">
          Quando completi almeno un giro in LMU, la sessione compare qui da sola.
        </EmptyState>
      </Page>
    )
  }

  const last = mine[mine.length - 1]
  return (
    <Page
      title="Panoramica"
      subtitle={`${fmtInt(tot.sessions)} sessioni, ${fmtInt(tot.laps)} giri e ${fmtKm(tot.km)} in ${Math.round(tot.hours)} ore, su ${plural(tot.tracks, 'pista', 'piste')} con ${plural(tot.cars, 'auto', 'auto')}. Dal ${fmtDate(mine[0].date)}.`}
    >
      <LastSession ms={last} />

      <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-12">
        <Section title="Sessioni recenti" aside={<Link to="/sessioni" className="link">Tutte</Link>}>
          <div className="-mx-3">
            <table className="sheet">
              <thead>
                <tr>
                  <th className="text-left">Data</th>
                  <th className="text-left">Tipo</th>
                  <th className="text-left">Pista</th>
                  <th className="text-right">Giro migliore</th>
                  <th className="text-right">Dal record</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((ms) => {
                  const pb = combos.get(ms.key)?.bestLap?.time ?? null
                  const delta = ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null
                  return (
                    <tr key={ms.id} className="row-link" tabIndex={0} onClick={() => navigate(sessionPath(ms.id))} onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(ms.id))}>
                      <td className="text-muted">{fmtRelative(ms.date)}</td>
                      <td><TypeLabel type={ms.type} /></td>
                      <td className="max-w-[230px] truncate">
                        {ms.track}
                        <div className="truncate text-[12px] text-faint">{ms.car}</div>
                      </td>
                      <td className="text-right"><LapTime value={ms.bestTime} color={delta !== null && Math.abs(delta) < 0.0005 ? 'pb' : 'none'} /></td>
                      <td className="text-right"><Delta value={delta} /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="Record battuti">
          {records.length === 0 ? (
            <p className="text-[13px] text-muted">Nessun record battuto per ora. Torna su una pista già provata con la stessa auto e migliora il tempo.</p>
          ) : (
            <ul>
              {records.map((r) => (
                <li key={r.session.id} className="border-t border-ink-800 first:border-0">
                  <Link to={sessionPath(r.session.id)} className="-mx-3 flex items-baseline gap-4 rounded-md px-3 py-2.5 hover:bg-ink-900">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px]">{r.session.track}</div>
                      <div className="truncate text-[12px] text-faint">
                        {r.session.car}, {fmtRelative(r.session.date)}
                      </div>
                    </div>
                    <div className="text-right">
                      <LapTime value={r.time} color="pb" className="text-[14px] font-medium" />
                      <div className="num text-[12px] text-best">{fmtDelta(-r.improvement)}</div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section title="Piste più guidate" aside={<Link to="/piste" className="link">Tutte le piste</Link>}>
        <div className="-mx-3">
          <table className="sheet">
            <thead>
              <tr>
                <th className="text-left">Pista</th>
                <th className="w-[38%] text-left">Giri</th>
                <th className="text-right">Km</th>
                <th className="text-right">Record</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.track} className="row-link" tabIndex={0} onClick={() => navigate(trackPath(t.track))} onKeyDown={(e) => e.key === 'Enter' && navigate(trackPath(t.track))}>
                  <td>{t.track}</td>
                  <td>
                    <div className="flex items-center gap-3">
                      <div className="h-1 flex-1 rounded-full bg-ink-800">
                        <div className="h-full rounded-full bg-muted" style={{ width: `${(t.laps / tracks[0].laps) * 100}%` }} />
                      </div>
                      <span className="num w-10 text-right text-muted">{t.laps}</span>
                    </div>
                  </td>
                  <td className="num text-right text-muted">{fmtInt(t.km)}</td>
                  <td className="text-right">
                    <LapTime value={t.best?.time} />
                    <div className="truncate text-[12px] text-faint">{t.bestCar}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </Page>
  )
}
