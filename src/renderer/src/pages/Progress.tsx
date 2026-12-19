import { useEffect, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ArrowDownRight, ArrowUpRight, Lightbulb, TrendingUp } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { comboKey, improvementReport, pbHistory, SECTORS, uniqueSorted, type ComboRecords } from '../lib/stats'
import { fmtDate, fmtDateShort, fmtDelta, fmtLap, SESSION_TYPE_LABEL } from '../lib/format'
import { sessionPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { Select } from '../components/Select'
import { StatCell } from '../components/StatCell'
import { ClassChip } from '../components/Badges'
import { EmptyState } from '../components/EmptyState'
import { ProgressChart, type ProgressRow } from '../charts/ProgressChart'
import { SectorDeltaChart, type SectorRow } from '../charts/SectorDeltaChart'
import { MultiLineChart, type MultiRow } from '../charts/MultiLineChart'
import { BarScoreChart, type ScoreRow } from '../charts/BarScoreChart'
import { niceDomain, SECTOR_COLORS, SERIES } from '../charts/common'

function Insights({ combo }: { combo: ComboRecords }) {
  const report = useMemo(() => improvementReport(combo, 3), [combo])
  const maxGap = Math.max(0.1, ...report.sectors.map((s) => s.recentGap ?? 0))
  return (
    <Card title="Dove migliorare" hint={`Ultime ${report.sessionsUsed} sessioni con giri puliti, confrontate con il tuo miglior settore`}>
      <div className="flex flex-col gap-3">
        {report.sectors.map((s) => {
          const weakest = report.weakest?.sector === s.sector && (s.recentGap ?? 0) > 0.005
          return (
            <div key={s.sector}>
              <div className="mb-1 flex items-baseline justify-between text-[12px]">
                <span className="flex items-center gap-1.5 text-fg/90">
                  <span className="h-[3px] w-3 rounded-full" style={{ background: SECTOR_COLORS[s.sector] }} />
                  Settore {s.sector + 1}
                  {weakest && <span className="rounded bg-slower/15 px-1.5 text-[11px] text-slower">perdi di più</span>}
                </span>
                <span className="flex items-center gap-3">
                  {s.gain !== null && Math.abs(s.gain) > 0.005 && (
                    <span className={`num inline-flex items-center gap-0.5 ${s.gain > 0 ? 'text-best' : 'text-muted'}`}>
                      {s.gain > 0 ? <ArrowDownRight size={12} /> : <ArrowUpRight size={12} />}
                      {fmtDelta(-s.gain)}
                    </span>
                  )}
                  <span className="num text-fg">{fmtDelta(s.recentGap)}</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-ink-800">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${((s.recentGap ?? 0) / maxGap) * 100}%`, background: weakest ? 'var(--color-slower)' : 'var(--color-ink-600)' }}
                />
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-5 flex flex-col gap-2 border-t border-ink-700/70 pt-4">
        {report.messages.map((m) => (
          <p key={m} className="flex gap-2 text-[13px] leading-5 text-fg/90">
            <Lightbulb size={15} className="mt-0.5 shrink-0 text-accent" />
            {m}
          </p>
        ))}
      </div>
      <p className="label mt-3">Barra: distacco medio dal miglior settore. Freccia: variazione rispetto alle 3 sessioni precedenti.</p>
    </Card>
  )
}

export default function Progress() {
  const combos = useData((s) => s.combos)
  const storedKey = useUi((s) => s.progressKey)
  const setStoredKey = useUi((s) => s.setProgressKey)
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()

  const list = useMemo(() => [...combos.values()].sort((a, b) => b.sessions.length - a.sessions.length), [combos])
  const requested = params.get('combo')
  const key =
    (requested && combos.has(requested) && requested) || (storedKey && combos.has(storedKey) && storedKey) || list[0]?.key || null
  const combo = key ? combos.get(key) : undefined

  useEffect(() => {
    if (key && key !== storedKey) setStoredKey(key)
  }, [key, storedKey, setStoredKey])

  const select = (track: string, car: string): void => {
    const k = comboKey(track, car)
    const target = combos.has(k) ? k : list.find((c) => c.track === track)?.key
    if (target) setParams({ combo: target }, { replace: true })
  }

  const data = useMemo(() => {
    if (!combo) return null
    const steps = pbHistory(combo)
    const progress: ProgressRow[] = steps.map((s, i) => ({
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
      detail: `Deviazione standard ±${s.stdev?.toFixed(3)}s su ${s.cleanLaps.length} giri puliti`
    }))
    const firstBest = steps.find((s) => s.sessionBest !== null)?.sessionBest ?? null
    const last = [...steps].reverse().find((s) => s.sessionBest !== null) ?? null
    return { progress, sectors, withSectors, pace, paced, consistency, firstBest, last }
  }, [combo])

  if (!combo || !data) {
    return (
      <Page title="Progressi">
        <Card>
          <EmptyState icon={TrendingUp} title="Nessun dato da confrontare">
            Gira almeno una sessione per vedere i tuoi progressi.
          </EmptyState>
        </Card>
      </Page>
    )
  }

  const tracks = uniqueSorted(list.map((c) => c.track))
  const cars = list.filter((c) => c.track === combo.track).sort((a, b) => b.sessions.length - a.sessions.length)
  const pb = combo.bestLap

  return (
    <Page
      title="Progressi"
      subtitle={
        <span className="flex items-center gap-2">
          <ClassChip carClass={combo.carClass} />
          {combo.track}, {combo.car}
        </span>
      }
      actions={
        <div className="flex gap-3">
          <Select className="w-64" label="Pista" value={combo.track} options={tracks.map((t) => ({ value: t, label: t }))} onChange={(t) => select(t, combo.car)} />
          <Select
            className="w-64"
            label="Auto"
            value={combo.car}
            options={cars.map((c) => ({ value: c.car, label: `${c.car} (${c.sessions.length})` }))}
            onChange={(c) => select(combo.track, c)}
          />
        </div>
      }
    >
      <section className="card grid grid-cols-4 divide-x divide-ink-700">
        <StatCell className="px-5 py-4" label="Record personale" value={<span className="t-pb">{fmtLap(pb?.time)}</span>} sub={pb ? `${fmtDate(pb.date)}, ${SESSION_TYPE_LABEL[pb.type]}` : 'Nessun giro valido'} />
        <StatCell className="px-5 py-4" label="Dalla prima sessione" value={fmtDelta(pb && data.firstBest !== null ? pb.time - data.firstBest : null)} sub={data.firstBest !== null ? `Primo giro migliore ${fmtLap(data.firstBest)}` : undefined} />
        <StatCell className="px-5 py-4" label="Ultima sessione" value={fmtLap(data.last?.sessionBest)} sub={data.last && pb ? `${fmtDelta((data.last.sessionBest ?? 0) - pb.time)} dal record` : undefined} />
        <StatCell className="px-5 py-4" label="Sessioni" value={combo.sessions.length} sub={`${combo.sessions.reduce((a, s) => a + s.validLaps.length, 0)} giri con tempo`} />
      </section>

      <Card title="Giro migliore per sessione" hint="La linea viola è il tuo record: scende ogni volta che lo batti">
        {data.progress.some((r) => r.sessionBest !== null) ? (
          <ProgressChart rows={data.progress} onSelect={(i) => combo.sessions[i] && navigate(sessionPath(combo.sessions[i].id))} />
        ) : (
          <EmptyState icon={TrendingUp} title="Nessun giro valido con questa combinazione" compact />
        )}
      </Card>

      <div className="grid grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-5">
        <Card title="Settori nel tempo" hint="Miglior settore pulito di ogni sessione, come distacco dal tuo record del settore">
          {data.sectors.length >= 2 ? (
            <SectorDeltaChart
              rows={data.sectors}
              refLabel="tuo miglior settore di sempre"
              xFormatter={(x) => (data.withSectors[x] ? fmtDateShort(data.withSectors[x].date) : '')}
              height={260}
            />
          ) : (
            <EmptyState icon={TrendingUp} title="Servono almeno due sessioni con giri puliti" compact />
          )}
        </Card>
        <Insights combo={combo} />
      </div>

      <div className="grid grid-cols-2 gap-5">
        <Card title="Passo nel tempo" hint="Media dei giri puliti, in gara e in prova">
          {data.pace.length > 0 ? (
            <MultiLineChart
              rows={data.pace}
              series={[
                { key: 'race', label: 'Passo gara', color: SERIES[0] },
                { key: 'practice', label: 'Passo di prova', color: SERIES[1] }
              ]}
              yFormatter={(v) => fmtLap(v)}
              xFormatter={(x) => (data.paced[x] ? fmtDateShort(data.paced[x].date) : '')}
              domain={niceDomain(data.paced.map((s) => s.paceMean as number), 0.4)}
              yWidth={64}
              dots
            />
          ) : (
            <EmptyState icon={TrendingUp} title="Nessuna sessione con almeno 3 giri puliti" compact />
          )}
        </Card>
        <Card title="Costanza nel tempo" hint="Punteggio 0-100: più alto, giri più regolari">
          {data.consistency.length > 0 ? (
            <BarScoreChart rows={data.consistency} xFormatter={(x) => (data.paced[x] ? fmtDateShort(data.paced[x].date) : '')} />
          ) : (
            <EmptyState icon={TrendingUp} title="Nessuna sessione con almeno 3 giri puliti" compact />
          )}
        </Card>
      </div>
    </Page>
  )
}
