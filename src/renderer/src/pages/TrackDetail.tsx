import { useReplaceParams } from '../lib/nav'
import { useEffect, useMemo, useRef } from 'react'
import { useNavigate, useParams } from 'react-router'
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
import { sessionPath, fromHere } from '../lib/routes'
import { Page } from '../components/Page'
import { Panel, Section } from '../components/Section'
import { Pager, slicePage, usePage } from '../components/Pager'
import { CarPicker, ALL_CARS, CLASS_PREFIX } from '../components/CarPicker'
import { venueIdOf } from '../lib/trackmaps'
import { dlcName, lmuTrack } from '../lib/lmu'
import { TrackMap } from '../components/TrackMap'
import { Glow } from '../components/Motion'
import { Tabs } from '../components/Tabs'
import { carSummaries } from '../lib/catalog'
import { useUi } from '../store/ui'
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

const ALL = ALL_CARS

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
          <ProgressChart rows={data.progress} onSelect={(i) => combo.sessions[i] && navigate(sessionPath(combo.sessions[i].id), fromHere(combo.sessions[i].track))} />
        </Panel>
      </Section>

      <Section title="Dove migliorare">
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-10">
          <Panel>
            {data.sectors.length >= 2 ? (
              <SectorDeltaChart rows={data.sectors} refLabel="tuo miglior settore di sempre" xFormatter={dateOf(data.withSectors)} height={100} unit="sessione" />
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

type TabKey = 'andamento' | 'sessioni' | 'piloti'
const TAB_KEYS: TabKey[] = ['andamento', 'sessioni', 'piloti']

/** Sessioni per pagina nella scheda "Le tue sessioni". */
const BOARD_PAGE = 20

export default function TrackDetail() {
  const { track: trackParam = '' } = useParams()
  const track = decodeURIComponent(trackParam)
  const all = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
  const ctx = useUi((s) => s.ctx)
  const navigate = useNavigate()
  const [params, updateParams] = useReplaceParams()
  // La scheda sta nell'indirizzo: tornando indietro da un pilota si ritrova quella aperta.
  const tabParam = params.get('scheda')
  const tab: TabKey | null = TAB_KEYS.includes(tabParam as TabKey) ? (tabParam as TabKey) : null
  const setTab = (t: TabKey): void => updateParams((next) => next.set('scheda', t))

  const onTrack = useMemo(() => all.filter((m) => m.track === track), [all, track])
  const carStats = useMemo(
    () => carSummaries(onTrack).map((c) => ({ car: c.car, carClass: c.carClass, number: c.number, sessions: c.sessions.length })).sort((a, b) => b.sessions - a.sessions),
    [onTrack]
  )

  // Scelta: link con ?auto, poi il contesto in alto (auto o classe), poi l'auto più usata qui.
  const ctxChoice = ctx.car && carStats.some((c) => c.car === ctx.car) ? ctx.car : ctx.carClass && carStats.some((c) => c.carClass === ctx.carClass) ? CLASS_PREFIX + ctx.carClass : null
  const selection = params.get('auto') ?? ctxChoice ?? carStats[0]?.car ?? ALL
  const selectedClass = selection.startsWith(CLASS_PREFIX) ? selection.slice(CLASS_PREFIX.length) : null
  const selectedCar = selection !== ALL && !selectedClass ? selection : null

  const filtered = useMemo(
    () => onTrack.filter((m) => (selectedCar ? m.car === selectedCar : selectedClass ? m.carClass === selectedClass : true)),
    [onTrack, selectedCar, selectedClass]
  )
  const board = useMemo(() => leaderboard(filtered), [filtered])
  // "Le tue sessioni": 20 per pagina; cambiando auto o classe si riparte dalla prima.
  const [pageParam, setPage] = usePage()
  const { items: boardPage, page } = slicePage(board, pageParam, BOARD_PAGE)
  const lastSelection = useRef(selection)
  useEffect(() => {
    if (lastSelection.current === selection) return
    lastSelection.current = selection
    setPage(1)
  }, [selection, setPage])
  const sectors = useMemo(() => bestSectorsOf(filtered), [filtered])
  const ideal = idealOf(sectors)
  const pace = useMemo(() => bestRacePace(filtered), [filtered])
  const combo = selectedCar ? combos.get(comboKey(track, selectedCar)) : undefined
  const back = { to: '/piste', label: 'Piste' }
  const rankClass = selectedClass ?? carStats.find((c) => c.car === selectedCar)?.carClass ?? carStats[0]?.carClass ?? null

  if (onTrack.length === 0) {
    return (
      <Page title={track || 'Pista'} back={back}>
        <EmptyState title="Nessuna sessione su questa pista" />
      </Page>
    )
  }

  const top = board[0]
  const topSectors = top ? SECTORS.map((i) => sectorOf(top.lap, i)) : [null, null, null]
  const topColors: TimingColor[] = SECTORS.map((i) => (topSectors[i] !== null && sectors[i]?.time === topSectors[i] ? 'pb' : 'none'))
  const mixedCars = !selectedCar && new Set(sectors.map((s) => s?.car)).size > 1
  const first = onTrack[0].session
  const glow = rankClass ? classInfo(rankClass).color : null
  const canProgress = Boolean(combo && combo.sessions.length >= 2)
  const activeTab: TabKey = tab ?? (canProgress ? 'andamento' : 'sessioni')

  const dlcOf = lmuTrack(venueIdOf(first.trackVenue, track))?.dlc ?? null
  return (
    <Page
      back={back}
      glow={glow}
      title={track}
      subtitle={`${first.trackVenue !== track ? `${first.trackVenue}, ` : ''}${fmtLength(first.trackLength)}. ${onTrack.length} sessioni su questa pista.${dlcOf ? ` Pista del DLC ${dlcName(dlcOf)}.` : ''}`}
      actions={<CarPicker value={selection} cars={carStats} onChange={(v) => updateParams((next) => next.set('auto', v))} />}
    >
      {board.length === 0 ? (
        <EmptyState title="Nessun giro valido con questa scelta">Prova con un'altra auto o con tutte le auto.</EmptyState>
      ) : (
        <section data-tour="track-hero" className="surface relative isolate grid grid-cols-[minmax(0,1fr)_400px] items-center gap-10 overflow-hidden p-8">
          <Glow color={glow} />
          <div className="min-w-0">
            <HeroLap
              label={selectedCar ? `Il tuo record con ${selectedCar}` : selectedClass ? `Il tuo record con le ${classInfo(selectedClass).label}` : 'Il tuo record su questa pista'}
              time={top?.time ?? null}
              color="pb"
              sectors={topSectors}
              sectorColors={topColors}
              note={top ? `${selectedCar ? '' : `${top.session.car}, `}${SESSION_TYPE_LABEL[top.session.type].toLowerCase()} del ${fmtDate(top.session.date)}` : null}
            />
            <div className="mt-8 grid grid-cols-3 gap-x-6 gap-y-5 border-t border-white/[0.06] pt-6">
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
          </div>
          <div className="grid place-items-center">
            <TrackMap venue={first.trackVenue} course={track} length={first.trackLength} size={360} weight={4} glow={glow} />
          </div>
        </section>
      )}

      {board.length > 0 && (
        <div className="flex flex-col gap-8">
          <Tabs
            label="Sezioni della pista"
            value={activeTab}
            onChange={setTab}
            options={[
              { value: 'andamento', label: 'Andamento' },
              { value: 'sessioni', label: 'Le tue sessioni', count: board.length },
              { value: 'piloti', label: 'Tra i piloti incontrati' }
            ]}
          />

          {activeTab === 'andamento' &&
            (combo && canProgress ? (
              <Progress combo={combo} />
            ) : (
              <EmptyState title={selectedCar ? 'Serve almeno un\'altra sessione con questa auto' : 'Scegli un\'auto'}>
                {selectedCar ? 'L\'andamento compare dalla seconda sessione.' : 'L\'andamento si calcola per una sola auto: sceglila in alto a destra.'}
              </EmptyState>
            ))}

          {activeTab === 'piloti' && (rankClass ? <TrackRanking track={track} carClass={rankClass} /> : null)}

          {activeTab === 'sessioni' && (
            <Section aside="Il giro migliore di ogni sessione, dal più veloce">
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
                    {boardPage.map((r, i) => {
                      const idx = (page - 1) * BOARD_PAGE + i
                      return (
                      <tr
                        key={r.session.id}
                        tabIndex={0}
                        className="row-link"
                        onClick={() => navigate(sessionPath(r.session.id), fromHere(track))}
                        onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(r.session.id), fromHere(track))}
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
                      )
                    })}
                  </tbody>
                </table>
                {board.length > BOARD_PAGE && (
                  <div className="px-3">
                    <Pager page={page} pageSize={BOARD_PAGE} total={board.length} onPage={setPage} noun={['sessione', 'sessioni']} />
                  </div>
                )}
              </div>
            </Section>
          )}
        </div>
      )}
    </Page>
  )
}
