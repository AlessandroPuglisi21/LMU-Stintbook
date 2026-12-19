import { useMemo } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router'
import { useData } from '../store/data'
import {
  bestRacePace,
  bestSectorsOf,
  comboKey,
  idealOf,
  leaderboard,
  pbHistory,
  sectorOf,
  SECTORS,
  type ComboRecords,
  type MySession,
  type TimingColor
} from '../lib/stats'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtDateShort, fmtDelta, fmtLength, SESSION_TYPE_LABEL, sessionTickFormatter } from '../lib/format'
import { sessionPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Panel, Section } from '../components/Section'
import { Select, type SelectGroup } from '../components/Select'
import { Figure } from '../components/Figure'
import { HeroLap } from '../components/HeroLap'
import { ClassBadge, TypeLabel } from '../components/Badges'
import { LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'
import { Insights } from '../components/Insights'
import { TrackRanking } from '../components/TrackRanking'
import { ProgressChart, type ProgressRow } from '../charts/ProgressChart'
import { SectorDeltaChart, type SectorRow } from '../charts/SectorDeltaChart'
import { MultiLineChart, type MultiRow } from '../charts/MultiLineChart'
import { BarScoreChart, type ScoreRow } from '../charts/BarScoreChart'
import { niceDomain, SERIES } from '../charts/common'

const ALL = 'tutte'
const CLASS_PREFIX = 'classe:'

/** Andamento nel tempo per una combinazione pista + auto. */
function Progress({ combo }: { combo: ComboRecords }) {
  const navigate = useNavigate()
  const data = useMemo(() => {
    const progress: ProgressRow[] = pbHistory(combo).map((s, i) => ({
      x: i,
      date: s.session.date,
      type: s.session.type,
      sessionBest: s.sessionBest,
      pb: s.pb,
      improvement: s.improvement
    }))
    const withSectors = combo.sessions.filter((s) => s.cleanBestSectors.some((v) => v !== null))
    const sectors: SectorRow[] = withSectors.map((s, i) => ({
      x: i,
      title: `${fmtDate(s.date)}, ${SESSION_TYPE_LABEL[s.type]}`,
      t: s.cleanBestSectors,
      d: SECTORS.map((k) => {
        const v = s.cleanBestSectors[k]
        const b = combo.bestSectors[k]?.time
        return v !== null && b !== undefined ? v - b : null
      }) as SectorRow['d']
    }))
    const paced = combo.sessions.filter((s) => s.paceMean !== null && (s.type === 'R' || s.type === 'P'))
    const pace: MultiRow[] = paced.map((s, i) => ({
      x: i,
      title: `${fmtDate(s.date)}, ${SESSION_TYPE_LABEL[s.type]}`,
      race: s.type === 'R' ? s.paceMean : null,
      practice: s.type === 'P' ? s.paceMean : null
    }))
    const consistency: ScoreRow[] = paced.map((s, i) => ({
      x: i,
      title: `${fmtDate(s.date)}, ${SESSION_TYPE_LABEL[s.type]}`,
      value: s.consistency,
      detail: `±${s.stdev?.toFixed(3)} s su ${s.cleanLaps.length} giri puliti`
    }))
    return { progress, withSectors, sectors, paced, pace, consistency }
  }, [combo])

  const dateOf = (list: MySession[]): ((x: number) => string) => sessionTickFormatter(list.map((s) => s.date))

  return (
    <>
      <Section title="Giro migliore, sessione dopo sessione">
        <Panel>
          <p className="mb-4 text-[13px] text-muted">La linea viola è il tuo record: scende ogni volta che lo batti. Clic su un punto per aprire la sessione.</p>
          <ProgressChart rows={data.progress} onSelect={(i) => combo.sessions[i] && navigate(sessionPath(combo.sessions[i].id))} />
        </Panel>
      </Section>

      <Section title="Dove migliorare">
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-10">
          <Panel>
            {data.sectors.length >= 2 ? (
              <SectorDeltaChart rows={data.sectors} refLabel="tuo miglior settore" xFormatter={dateOf(data.withSectors)} height={240} />
            ) : (
              <EmptyState title="Servono almeno due sessioni con giri puliti" />
            )}
          </Panel>
          <Insights combo={combo} />
        </div>
      </Section>

      {data.pace.length > 0 && (
        <Section title="Passo e costanza">
          <div className="grid grid-cols-2 gap-6">
            <Panel>
              <p className="mb-4 text-[13px] text-muted">Media dei giri puliti.</p>
              <MultiLineChart
                rows={data.pace}
                series={[
                  ...(data.paced.some((s) => s.type === 'R') ? [{ key: 'race', label: 'In gara', color: SERIES[0] }] : []),
                  ...(data.paced.some((s) => s.type === 'P') ? [{ key: 'practice', label: 'In prova', color: SERIES[1] }] : [])
                ]}
                yFormatter={(v) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`}
                valueFormatter={(v) => `${Math.floor(v / 60)}:${(v % 60).toFixed(3).padStart(6, '0')}`}
                xFormatter={dateOf(data.paced)}
                domain={niceDomain(data.paced.map((s) => s.paceMean as number), 0.4)}
                yWidth={56}
                dots
              />
            </Panel>
            <Panel>
              <p className="mb-4 text-[13px] text-muted">Costanza da 0 a 100: più alta, giri più regolari.</p>
              <BarScoreChart rows={data.consistency} xFormatter={dateOf(data.paced)} />
            </Panel>
          </div>
        </Section>
      )}
    </>
  )
}

export default function TrackDetail() {
  const { track: trackParam = '' } = useParams()
  const track = decodeURIComponent(trackParam)
  const all = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()

  const onTrack = useMemo(() => all.filter((m) => m.track === track), [all, track])

  // Auto più usata su questa pista: è la scelta predefinita, così i progressi si vedono subito.
  const carStats = useMemo(() => {
    const m = new Map<string, { car: string; carClass: string; n: number }>()
    for (const s of onTrack) {
      const e = m.get(s.car) ?? { car: s.car, carClass: s.carClass, n: 0 }
      e.n++
      m.set(s.car, e)
    }
    return [...m.values()].sort((a, b) => b.n - a.n)
  }, [onTrack])

  const selection = params.get('auto') ?? carStats[0]?.car ?? ALL
  const selectedClass = selection.startsWith(CLASS_PREFIX) ? selection.slice(CLASS_PREFIX.length) : null
  const selectedCar = selection !== ALL && !selectedClass ? selection : null

  const filtered = useMemo(
    () => onTrack.filter((m) => (selectedCar ? m.car === selectedCar : selectedClass ? m.carClass === selectedClass : true)),
    [onTrack, selectedCar, selectedClass]
  )
  const board = useMemo(() => leaderboard(filtered), [filtered])
  const sectors = useMemo(() => bestSectorsOf(filtered), [filtered])
  const ideal = idealOf(sectors)
  const pace = useMemo(() => bestRacePace(filtered), [filtered])
  const combo = selectedCar ? combos.get(comboKey(track, selectedCar)) : undefined
  const back = { to: '/piste', label: 'Piste' }
  // Classe per il confronto con gli altri: quella dell'auto scelta, o la più usata qui.
  const rankClass = selectedClass ?? carStats.find((c) => c.car === selectedCar)?.carClass ?? carStats[0]?.carClass ?? null

  if (onTrack.length === 0) {
    return (
      <Page title={track || 'Pista'} back={back}>
        <EmptyState title="Nessuna sessione su questa pista" />
      </Page>
    )
  }

  const classes = [...new Set(carStats.map((c) => c.carClass))].sort((a, b) => classInfo(a).order - classInfo(b).order)
  const groups: SelectGroup[] = [
    { label: 'Insieme', options: [{ value: ALL, label: 'Tutte le auto' }, ...classes.map((c) => ({ value: CLASS_PREFIX + c, label: `Tutte le ${classInfo(c).label}` }))] },
    ...classes.map((c) => ({
      label: classInfo(c).label,
      options: carStats.filter((s) => s.carClass === c).map((s) => ({ value: s.car, label: `${s.car} (${s.n})` }))
    }))
  ]

  const top = board[0]
  const topSectors = top ? SECTORS.map((i) => sectorOf(top.lap, i)) : [null, null, null]
  const topColors: TimingColor[] = SECTORS.map((i) => (topSectors[i] !== null && sectors[i]?.time === topSectors[i] ? 'pb' : 'none'))
  const mixedCars = !selectedCar && new Set(sectors.map((s) => s?.car)).size > 1
  const venue = onTrack[0].session.trackVenue

  return (
    <Page
      back={back}
      title={track}
      subtitle={`${venue !== track ? `${venue}, ` : ''}${fmtLength(onTrack[0].session.trackLength)}. ${onTrack.length} sessioni su questa pista.`}
      actions={
        <Select
          className="w-72"
          label="Auto"
          value={selection}
          groups={groups}
          onChange={(v) => setParams({ auto: v }, { replace: true })}
        />
      }
    >
      {board.length === 0 ? (
        <EmptyState title="Nessun giro valido con questa scelta">Prova con un'altra auto o con tutte le auto.</EmptyState>
      ) : (
        <section className="grid grid-cols-[minmax(0,1fr)_minmax(0,420px)] items-end gap-12">
          <HeroLap
            label={selectedCar ? `Il tuo record con ${selectedCar}` : 'Il tuo record su questa pista'}
            time={top?.time ?? null}
            color="pb"
            sectors={topSectors}
            sectorColors={topColors}
            note={top ? `${selectedCar ? '' : `${top.session.car}, `}${SESSION_TYPE_LABEL[top.session.type].toLowerCase()} del ${fmtDate(top.session.date)}` : null}
          />
          <div className="grid grid-cols-3 gap-x-6 gap-y-6 pb-1">
            {sectors.map((s, i) => (
              <Figure
                key={i}
                label={`Miglior settore ${i + 1}`}
                value={<LapTime value={s?.time} color={s ? 'pb' : 'none'} />}
                note={s ? `${fmtDateShort(s.date)}${mixedCars ? `, ${s.car}` : ''}` : undefined}
              />
            ))}
            <Figure
              label="Giro ideale"
              value={<LapTime value={ideal} />}
              note={mixedCars ? 'Mescola auto diverse' : ideal !== null && top ? `${fmtDelta(ideal - top.time)} sul record` : undefined}
            />
            <Figure
              label="Miglior passo gara"
              value={<LapTime value={pace?.paceMean} />}
              note={pace ? `${fmtDateShort(pace.date)}${selectedCar ? '' : `, ${pace.car}`}` : 'Nessuna gara con 3 giri puliti'}
            />
            <Figure label="Sessioni" value={filtered.length} note={`${filtered.reduce((a, s) => a + s.validLaps.length, 0)} giri con tempo`} />
          </div>
        </section>
      )}

      {combo && combo.sessions.length >= 2 && <Progress combo={combo} />}
      {!selectedCar && board.length > 0 && (
        <p className="-mt-4 text-[13px] text-muted">Scegli un'auto in alto a destra per vedere come stai migliorando sessione dopo sessione.</p>
      )}

      {rankClass && <TrackRanking track={track} carClass={rankClass} />}

      {board.length > 0 && (
        <Section title="Classifica dei tuoi tempi" aside="Il giro migliore di ogni sessione, dal più veloce">
          <div className="-mx-3">
            <table className="sheet">
              <thead>
                <tr>
                  <th className="w-12 text-left">Pos.</th>
                  <th className="text-right">Tempo</th>
                  <th className="text-right">Distacco</th>
                  <th className="text-right">S1</th>
                  <th className="text-right">S2</th>
                  <th className="text-right">S3</th>
                  {!selectedCar && <th className="text-left">Auto</th>}
                  {!selectedCar && <th className="text-left">Classe</th>}
                  <th className="text-left">Tipo</th>
                  <th className="text-right">Data</th>
                </tr>
              </thead>
              <tbody>
                {board.map((r, idx) => (
                  <tr
                    key={r.session.id}
                    tabIndex={0}
                    className="row-link"
                    onClick={() => navigate(sessionPath(r.session.id))}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(r.session.id))}
                  >
                    <td className="num text-muted">{idx + 1}</td>
                    <td className="text-right">
                      <LapTime value={r.time} color={idx === 0 ? 'pb' : 'none'} className="font-semibold" />
                    </td>
                    <td className="num text-right text-muted">{idx === 0 ? '' : fmtDelta(r.delta)}</td>
                    {SECTORS.map((i) => {
                      const v = sectorOf(r.lap, i)
                      const isBest = v !== null && sectors[i]?.time === v
                      return (
                        <td key={i} className="text-right">
                          <LapTime value={v} color={isBest ? 'pb' : 'none'} className={isBest ? '' : 'text-muted'} />
                        </td>
                      )
                    })}
                    {!selectedCar && <td className="max-w-[240px] truncate">{r.session.car}</td>}
                    {!selectedCar && (
                      <td className="text-muted">
                        <ClassBadge carClass={r.session.carClass} />
                      </td>
                    )}
                    <td>
                      <TypeLabel type={r.session.type} />
                    </td>
                    <td className="text-right text-muted">{fmtDate(r.session.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}
    </Page>
  )
}
