import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ChevronLeft, Medal, SearchX } from 'lucide-react'
import { useData } from '../store/data'
import {
  bestRacePace,
  bestSectorsOf,
  idealOf,
  leaderboard,
  sectorOf,
  SECTORS,
  uniqueSorted,
  type TimingColor
} from '../lib/stats'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtDelta, fmtLap, fmtLength, SESSION_TYPE_LABEL } from '../lib/format'
import { progressPath, sessionPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { Select } from '../components/Select'
import { ClassBadge, TypeBadge } from '../components/Badges'
import { LapTime } from '../components/Time'
import { SectorStrip } from '../components/SectorStrip'
import { EmptyState } from '../components/EmptyState'

export default function TrackDetail() {
  const { track: trackParam = '' } = useParams()
  const track = decodeURIComponent(trackParam)
  const all = useData((s) => s.mine)
  const navigate = useNavigate()
  const [car, setCar] = useState('')
  const [carClass, setCarClass] = useState('')

  const onTrack = useMemo(() => all.filter((m) => m.track === track), [all, track])
  const filtered = useMemo(
    () => onTrack.filter((m) => (!car || m.car === car) && (!carClass || m.carClass === carClass)),
    [onTrack, car, carClass]
  )
  const board = useMemo(() => leaderboard(filtered), [filtered])
  const sectors = useMemo(() => bestSectorsOf(filtered), [filtered])
  const ideal = idealOf(sectors)
  const pace = useMemo(() => bestRacePace(filtered), [filtered])
  const top = board[0]

  const back = (
    <Link to="/piste" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-fg">
      <ChevronLeft size={15} /> Piste
    </Link>
  )

  if (onTrack.length === 0) {
    return (
      <Page title={track || 'Pista'} back={back}>
        <Card>
          <EmptyState icon={SearchX} title="Nessuna sessione su questa pista" />
        </Card>
      </Page>
    )
  }

  const classes = [...new Set(onTrack.map((m) => m.carClass))].sort((a, b) => classInfo(a).order - classInfo(b).order)
  const cars = uniqueSorted(onTrack.filter((m) => !carClass || m.carClass === carClass).map((m) => m.car))
  const venue = onTrack[0].session.trackVenue
  const topSectors = top ? SECTORS.map((i) => sectorOf(top.lap, i)) : [null, null, null]
  const topColors: TimingColor[] = SECTORS.map((i) => (topSectors[i] !== null && sectors[i]?.time === topSectors[i] ? 'pb' : 'none'))

  return (
    <Page
      back={back}
      title={track}
      subtitle={`${venue !== track ? `${venue}, ` : ''}${fmtLength(onTrack[0].session.trackLength)}, ${onTrack.length} sessioni`}
      actions={
        <div className="flex gap-3">
          <Select className="w-44" label="Classe" value={carClass} allLabel="Tutte" options={classes.map((c) => ({ value: c, label: classInfo(c).label }))} onChange={(v) => { setCarClass(v); setCar('') }} />
          <Select className="w-60" label="Auto" value={car} allLabel="Tutte le auto" options={cars.map((c) => ({ value: c, label: c }))} onChange={setCar} />
        </div>
      }
    >
      {board.length === 0 ? (
        <Card>
          <EmptyState icon={SearchX} title="Nessun giro valido con questa auto">
            Cambia auto o classe per vedere la classifica.
          </EmptyState>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-[1.1fr_1.6fr_1fr] gap-5">
            <Card title="Il tuo record" hint={top ? `${top.session.car}, ${fmtDate(top.session.date)}` : undefined}>
              <LapTime value={top?.time} color="pb" className="text-[34px] font-medium leading-none tracking-[-0.03em]" />
              <SectorStrip className="mt-4" sectors={topSectors} colors={topColors} showValues />
              {top && (
                <Link to={progressPath(top.session.key)} className="mt-4 inline-block text-[13px] text-accent hover:underline">
                  Vedi i progressi con questa auto
                </Link>
              )}
            </Card>

            <Card title="Migliori settori di sempre" hint="Ogni settore preso dal suo giro migliore">
              <div className="grid grid-cols-3 gap-3">
                {sectors.map((s, i) => (
                  <div key={i} className="rounded-lg bg-ink-850 p-3">
                    <div className="label">Settore {i + 1}</div>
                    <LapTime value={s?.time} color={s ? 'pb' : 'none'} className="mt-1 block text-[18px] font-medium" />
                    {s && (
                      <Link to={sessionPath(s.sessionId)} className="mt-1 block truncate text-[11px] text-muted hover:text-fg">
                        {fmtDate(s.date)}, {s.car}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-baseline justify-between border-t border-ink-700/70 pt-3">
                <span className="text-[13px] text-muted">Giro ideale di sempre</span>
                <span className="flex items-baseline gap-3">
                  <LapTime value={ideal} className="text-[18px] font-medium" />
                  {ideal !== null && top && <span className="num text-[12px] text-best">{fmtDelta(ideal - top.time)} sul record</span>}
                </span>
              </div>
              {new Set(sectors.map((s) => s?.car)).size > 1 && (
                <p className="label mt-2">Combina settori fatti con auto diverse: scegli un'auto per un ideale realistico.</p>
              )}
            </Card>

            <Card title="Miglior passo gara" hint="Media dei giri puliti in gara">
              {pace ? (
                <>
                  <LapTime value={pace.paceMean} className="text-[26px] font-medium leading-none tracking-[-0.03em]" />
                  <div className="mt-2 text-[12px] text-muted">
                    {pace.car}, {fmtDate(pace.date)}
                  </div>
                  <div className="mt-1 text-[12px] text-muted">
                    {pace.cleanLaps.length} giri puliti, costanza {pace.consistency}/100
                  </div>
                  <Link to={sessionPath(pace.id)} className="mt-4 inline-block text-[13px] text-accent hover:underline">
                    Apri la gara
                  </Link>
                </>
              ) : (
                <p className="text-[13px] leading-5 text-muted">Nessuna gara con almeno 3 giri puliti su questa pista{car ? ' con questa auto' : ''}.</p>
              )}
            </Card>
          </div>

          <Card title="Classifica personale" hint="Il tuo giro migliore di ogni sessione, dal più veloce" bodyClassName="px-2 pb-2 pt-3">
            <table className="w-full text-[13px]">
              <thead className="text-[12px] text-muted">
                <tr className="border-b border-ink-700">
                  <th className="w-14 px-3 py-2 text-left font-normal">Pos.</th>
                  <th className="px-3 py-2 text-right font-normal">Tempo</th>
                  <th className="px-3 py-2 text-right font-normal">Distacco</th>
                  <th className="px-3 py-2 text-right font-normal">S1</th>
                  <th className="px-3 py-2 text-right font-normal">S2</th>
                  <th className="px-3 py-2 text-right font-normal">S3</th>
                  <th className="px-3 py-2 pl-6 text-left font-normal">Auto</th>
                  <th className="px-3 py-2 text-left font-normal">Classe</th>
                  <th className="px-3 py-2 text-left font-normal">Tipo</th>
                  <th className="px-3 py-2 text-right font-normal">Data</th>
                </tr>
              </thead>
              <tbody>
                {board.map((r, idx) => (
                  <tr
                    key={r.session.id}
                    tabIndex={0}
                    onClick={() => navigate(sessionPath(r.session.id))}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(r.session.id))}
                    className="cursor-pointer border-b border-ink-700/40 last:border-0 hover:bg-ink-800 focus-visible:bg-ink-800"
                  >
                    <td className="px-3 py-2">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="num text-fg/90">{idx + 1}</span>
                        {idx < 3 && <Medal size={13} className={idx === 0 ? 'text-pb' : 'text-muted'} />}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <LapTime value={r.time} color={idx === 0 ? 'pb' : 'none'} className="font-medium" />
                    </td>
                    <td className="num px-3 py-2 text-right text-muted">{idx === 0 ? '' : fmtDelta(r.delta)}</td>
                    {SECTORS.map((i) => {
                      const v = sectorOf(r.lap, i)
                      return (
                        <td key={i} className="px-3 py-2 text-right">
                          <LapTime value={v} color={v !== null && sectors[i]?.time === v ? 'pb' : 'none'} className={v !== null && sectors[i]?.time === v ? '' : 'text-fg/80'} />
                        </td>
                      )
                    })}
                    <td className="max-w-[240px] truncate px-3 py-2 pl-6 text-fg/90">{r.session.car}</td>
                    <td className="px-3 py-2"><ClassBadge carClass={r.session.carClass} /></td>
                    <td className="px-3 py-2"><TypeBadge type={r.session.type} /></td>
                    <td className="px-3 py-2 text-right text-fg/80" title={SESSION_TYPE_LABEL[r.session.type]}>{fmtDate(r.session.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="label px-3 pb-1 pt-3">In viola il record e i settori che sono il tuo migliore di sempre. Distacco calcolato dal primo: {fmtLap(top?.time)}.</p>
          </Card>
        </>
      )}
    </Page>
  )
}
