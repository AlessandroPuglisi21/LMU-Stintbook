import { useMemo } from 'react'
import { Link } from 'react-router'
import { Flag, Trophy } from 'lucide-react'
import { useData } from '../store/data'
import { recentRecords, totals, trackSummaries, type MySession } from '../lib/stats'
import { fmtDate, fmtDelta, fmtDuration, fmtInt, fmtKm, fmtOne, fmtRelative, fmtTime, plural } from '../lib/format'
import { sessionPath, trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { StatCell } from '../components/StatCell'
import { TypeBadge, ClassBadge } from '../components/Badges'
import { LapTime, Delta } from '../components/Time'
import { EmptyState } from '../components/EmptyState'

function SessionRow({ ms, pb }: { ms: MySession; pb: number | null }) {
  const delta = ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null
  return (
    <Link
      to={sessionPath(ms.id)}
      className="grid grid-cols-[92px_28px_minmax(0,1fr)_96px_72px] items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-ink-800"
    >
      <div className="leading-tight">
        <div className="text-[13px] text-fg/90">{fmtRelative(ms.date)}</div>
        <div className="num text-[11px] text-muted">{fmtTime(ms.date)}</div>
      </div>
      <TypeBadge type={ms.type} />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-[13px] text-fg">{ms.track}</div>
        <div className="mt-0.5 flex items-center gap-2 truncate text-[12px] text-muted">
          <ClassBadge carClass={ms.carClass} />
          <span className="truncate">{ms.car}</span>
        </div>
      </div>
      <LapTime value={ms.bestTime} color={delta !== null && Math.abs(delta) < 0.0005 ? 'pb' : 'none'} className="text-right text-[14px]" />
      <Delta value={delta} className="text-right text-[12px]" />
    </Link>
  )
}

export default function Dashboard() {
  const mine = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
  const player = useData((s) => s.playerName)

  const tot = useMemo(() => totals(mine), [mine])
  const recent = useMemo(() => [...mine].reverse().slice(0, 8), [mine])
  const records = useMemo(() => recentRecords(combos, 6), [combos])
  const tracks = useMemo(() => trackSummaries(mine).slice(0, 6), [mine])

  if (mine.length === 0) {
    return (
      <Page title="Dashboard">
        <Card>
          <EmptyState icon={Flag} title="Ancora nessuna sessione con giri">
            Quando completi almeno un giro in LMU, il file dei risultati compare qui da solo.
          </EmptyState>
        </Card>
      </Page>
    )
  }

  const first = mine[0].date
  const maxLaps = Math.max(...tracks.map((t) => t.laps))

  return (
    <Page title="Dashboard" subtitle={`${player}, in pista dal ${fmtDate(first)}`}>
      {/* Contachilometri: un'unica striscia invece di sei card identiche */}
      <section className="card grid grid-cols-6 divide-x divide-ink-700">
        <StatCell className="px-5 py-4" label="Sessioni" value={fmtInt(tot.sessions)} sub={`${mine.filter((m) => m.type === 'R').length} gare`} />
        <StatCell className="px-5 py-4" label="Giri" value={fmtInt(tot.laps)} sub={`${fmtInt(tot.validLaps)} con tempo valido`} />
        <StatCell className="px-5 py-4" label="Chilometri" value={fmtInt(tot.km)} unit="km" sub={`${fmtOne(tot.km / 13626)} volte Le Mans 24h`} />
        <StatCell className="px-5 py-4" label="In pista" value={fmtOne(tot.hours)} unit="ore" sub={fmtDuration(tot.hours * 3600)} />
        <StatCell className="px-5 py-4" label="Piste" value={fmtInt(tot.tracks)} sub={tracks[0]?.track} />
        <StatCell className="px-5 py-4" label="Auto" value={fmtInt(tot.cars)} sub={`${combos.size} combinazioni pista e auto`} />
      </section>

      <div className="grid grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-5">
        <Card
          title="Ultime sessioni"
          hint="Giro migliore e distacco dal tuo record su quella pista con quell'auto"
          action={<Link to="/sessioni" className="text-[13px] text-accent hover:underline">Tutte le sessioni</Link>}
          bodyClassName="px-2 pb-2 pt-3"
        >
          {recent.map((ms) => (
            <SessionRow key={ms.id} ms={ms} pb={combos.get(ms.key)?.bestLap?.time ?? null} />
          ))}
        </Card>

        <Card title="Record recenti" hint="Gli ultimi record personali battuti" bodyClassName="px-2 pb-2 pt-3">
          {records.length === 0 ? (
            <EmptyState icon={Trophy} title="Nessun record battuto finora" compact>
              Torna su una combinazione pista e auto già provata e migliora il tuo tempo.
            </EmptyState>
          ) : (
            records.map((r) => (
              <Link
                key={r.session.id}
                to={sessionPath(r.session.id)}
                className="flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-ink-800"
              >
                <Trophy size={16} className="shrink-0 text-pb" />
                <div className="min-w-0 flex-1 leading-tight">
                  <div className="truncate text-[13px] text-fg">{r.session.track}</div>
                  <div className="truncate text-[12px] text-muted">
                    {r.session.car}, {fmtRelative(r.session.date)}
                  </div>
                </div>
                <div className="text-right leading-tight">
                  <LapTime value={r.time} color="pb" className="text-[14px]" />
                  <div className="num text-[12px] text-best">{fmtDelta(-r.improvement)}</div>
                </div>
              </Link>
            ))
          )}
        </Card>
      </div>

      <Card title="Piste più guidate" hint="Giri percorsi e record sulla pista" action={<Link to="/piste" className="text-[13px] text-accent hover:underline">Tutte le piste</Link>}>
        <div className="flex flex-col gap-1">
          {tracks.map((t) => (
            <Link key={t.track} to={trackPath(t.track)} className="group grid grid-cols-[minmax(0,260px)_minmax(0,1fr)_150px_110px] items-center gap-5 rounded-lg px-2 py-2 hover:bg-ink-800">
              <div className="min-w-0">
                <div className="truncate text-[13px] text-fg">{t.track}</div>
                <div className="text-[12px] text-muted">{plural(t.sessions.length, 'sessione', 'sessioni')}, {fmtKm(t.km)}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink-800 group-hover:bg-ink-700">
                  <div className="h-full rounded-full bg-accent/80" style={{ width: `${(t.laps / maxLaps) * 100}%` }} />
                </div>
                <span className="num w-16 text-right text-[12px] text-muted">{fmtInt(t.laps)} giri</span>
              </div>
              <div className="min-w-0 truncate text-right text-[12px] text-muted">{t.bestCar}</div>
              <LapTime value={t.best?.time} className="text-right text-[14px]" />
            </Link>
          ))}
        </div>
      </Card>
    </Page>
  )
}
