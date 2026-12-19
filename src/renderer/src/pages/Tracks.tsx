import { useMemo } from 'react'
import { Link } from 'react-router'
import { Route } from 'lucide-react'
import { useData } from '../store/data'
import { bestSectorsOf, sectorOf, SECTORS, trackSummaries, type TimingColor } from '../lib/stats'
import { fmtDate, fmtKm, fmtLength, plural } from '../lib/format'
import { trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { LapTime } from '../components/Time'
import { SectorStrip } from '../components/SectorStrip'
import { EmptyState } from '../components/EmptyState'

export default function Tracks() {
  const mine = useData((s) => s.mine)
  const tracks = useMemo(
    () =>
      trackSummaries(mine).map((t) => {
        const bestSectors = bestSectorsOf(t.sessions)
        const lap = t.best?.lap ?? null
        const sectors = lap ? SECTORS.map((i) => sectorOf(lap, i)) : [null, null, null]
        const colors: TimingColor[] = SECTORS.map((i) =>
          sectors[i] !== null && bestSectors[i]?.time === sectors[i] ? 'pb' : 'none'
        )
        const cars = new Set(t.sessions.map((s) => s.car)).size
        return { ...t, sectors, colors, cars, length: t.sessions[0].session.trackLength }
      }),
    [mine]
  )

  return (
    <Page title="Piste" subtitle={`${tracks.length} piste, ordinate per giri percorsi`}>
      {tracks.length === 0 ? (
        <Card>
          <EmptyState icon={Route} title="Nessuna pista ancora" />
        </Card>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {tracks.map((t) => (
            <Link
              key={t.track}
              to={trackPath(t.track)}
              className="card group flex flex-col p-5 transition-colors hover:border-ink-600 hover:bg-ink-850"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-[15px] font-semibold tracking-tight group-hover:text-accent">{t.track}</h2>
                  <p className="label mt-0.5 truncate">
                    {t.venue !== t.track ? `${t.venue}, ` : ''}
                    {fmtLength(t.length)}
                  </p>
                </div>
                <span className="num shrink-0 rounded-md bg-ink-800 px-2 py-1 text-[11px] text-muted">{plural(t.laps, 'giro', 'giri')}</span>
              </div>
              <div className="mt-5">
                <div className="label">Record della pista</div>
                <LapTime value={t.best?.time} color={t.best ? 'pb' : 'none'} className="mt-1 block text-[26px] font-medium leading-none tracking-[-0.03em]" />
                <div className="mt-1 truncate text-[12px] text-muted">
                  {t.best ? `${t.bestCar}, ${fmtDate(t.best.date)}` : 'Nessun giro valido'}
                </div>
              </div>
              <SectorStrip className="mt-4" sectors={t.sectors} colors={t.colors} />
              <div className="mt-4 flex justify-between border-t border-ink-700/70 pt-3 text-[12px] text-muted">
                <span>{plural(t.sessions.length, 'sessione', 'sessioni')}</span>
                <span>{plural(t.cars, 'auto', 'auto')}</span>
                <span>{fmtKm(t.km)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
      <p className="label -mt-2">La barra sotto il record mostra i tre settori: in viola quelli che sono anche il tuo miglior settore di sempre sulla pista.</p>
    </Page>
  )
}
