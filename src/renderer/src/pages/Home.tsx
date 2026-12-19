import { useMemo } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowUpRight } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { filterContext, hasContext } from '../lib/context'
import { carSummaries, mapOf } from '../lib/catalog'
import { recentRecords, sectorColor, sectorOf, SECTORS, totals, trackSummaries, type MySession } from '../lib/stats'
import { myPlacing } from '../lib/field'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtDelta, fmtLap, fmtRelative, plural, SESSION_TYPE_LABEL } from '../lib/format'
import { carPath, sessionPath, trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { HeroLap } from '../components/HeroLap'
import { TrackMap } from '../components/TrackMap'
import { NumberPanel } from '../components/NumberPanel'
import { SessionCard } from '../components/SessionCard'
import { CountUp, Glow, Stagger, StaggerItem } from '../components/Motion'
import { EmptyState } from '../components/EmptyState'

const DAY = 86400000

function LastSession({ ms }: { ms: MySession }) {
  const combo = useData((s) => s.combos.get(ms.key))
  const playerName = useData((s) => s.playerName) ?? ''
  const placing = myPlacing(ms, playerName)
  const best = ms.bestLap
  const isPb = combo?.bestLap?.sessionId === ms.id
  const pb = combo?.bestLap?.time ?? null
  const color = classInfo(ms.carClass).color
  return (
    <Link to={sessionPath(ms.id)} className="surface group relative isolate grid grid-cols-[minmax(0,1fr)_420px] items-center gap-8 overflow-hidden p-8">
      <Glow color={color} />
      <div className="min-w-0">
        <div className="mb-5 flex items-center gap-3">
          <NumberPanel number={ms.me.carNumber} carClass={ms.carClass} />
          <div className="min-w-0">
            <div className="text-[13px] text-muted">
              Ultima sessione, {fmtRelative(ms.date)}
            </div>
            <div className="display truncate text-[24px] font-semibold leading-tight">
              {ms.title ?? `${SESSION_TYPE_LABEL[ms.type]} a ${ms.track}`}
            </div>
          </div>
        </div>
        <HeroLap
          label={`Giro migliore con ${ms.car}`}
          time={ms.bestTime}
          color={isPb ? 'pb' : 'best'}
          sectors={best ? SECTORS.map((i) => sectorOf(best, i)) : [null, null, null]}
          sectorColors={best ? SECTORS.map((i) => sectorColor(best, null, i, ms, combo)) : []}
          note={isPb ? 'Nuovo record personale con questa auto' : pb !== null && ms.bestTime !== null ? `${fmtDelta(ms.bestTime - pb)} dal tuo record (${fmtLap(pb)})` : null}
        />
        <div className="mt-7 flex items-center gap-8">
          {placing && (
            <div>
              <div className="text-[12px] text-faint">{ms.type === 'R' ? 'Al traguardo' : 'Posizione'}</div>
              <div className="display text-[26px] font-bold leading-tight">
                P{placing.pos}
                <span className="ml-1 text-[15px] font-medium text-faint">su {placing.of}</span>
              </div>
            </div>
          )}
          <div>
            <div className="text-[12px] text-faint">Giri</div>
            <div className="display text-[26px] font-bold leading-tight">{ms.laps.length}</div>
          </div>
          <div>
            <div className="text-[12px] text-faint">{ms.type === 'R' ? 'Passo gara' : 'Passo'}</div>
            <div className="display text-[26px] font-bold leading-tight">{fmtLap(ms.paceMean)}</div>
          </div>
          <span className="ml-auto flex items-center gap-1 text-[13px] text-muted transition-colors group-hover:text-fg">
            Apri la sessione <ArrowUpRight size={15} />
          </span>
        </div>
      </div>
      <div className="grid place-items-center">
        <TrackMap {...mapOf(ms)} size={380} weight={4} glow={color} />
      </div>
    </Link>
  )
}

function StatTile({ label, value, format, prev, unit }: { label: string; value: number; format?: (v: number) => string; prev: number; unit?: string }) {
  const diff = value - prev
  return (
    <div className="surface px-5 py-4">
      <div className="text-[12px] text-faint">{label}</div>
      <div className="display mt-1 text-[32px] font-bold leading-none">
        <CountUp value={value} format={format} />
        {unit && <span className="ml-1 text-[15px] font-medium text-faint">{unit}</span>}
      </div>
      <div className={`num mt-2 text-[12px] ${diff > 0 ? 'text-best' : 'text-faint'}`}>
        {diff === 0 ? 'come i 30 giorni prima' : `${diff > 0 ? '+' : '−'}${(format ?? ((v: number) => Math.round(v).toLocaleString('it-IT')))(Math.abs(diff))} sui 30 giorni prima`}
      </div>
    </div>
  )
}

export default function Home() {
  const all = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
  const playerName = useData((s) => s.playerName)
  const ctx = useUi((s) => s.ctx)
  const mine = useMemo(() => filterContext(all, ctx), [all, ctx])

  const data = useMemo(() => {
    const now = Date.now()
    const last = mine.filter((m) => m.date >= now - 30 * DAY)
    const prev = mine.filter((m) => m.date < now - 30 * DAY && m.date >= now - 60 * DAY)
    const keys = new Set(mine.map((m) => m.key))
    const scopedCombos = new Map([...combos].filter(([k]) => keys.has(k)))
    const records = recentRecords(scopedCombos, 50)
    const recordIds = new Set(records.map((r) => r.session.id))
    return {
      t: totals(mine),
      last: totals(last),
      prev: totals(prev),
      recLast: records.filter((r) => r.session.date >= now - 30 * DAY).length,
      recPrev: records.filter((r) => r.session.date < now - 30 * DAY && r.session.date >= now - 60 * DAY).length,
      records: records.slice(0, 6),
      recordIds,
      recent: [...mine].reverse().slice(0, 7),
      cars: carSummaries(mine).slice(0, 4),
      tracks: trackSummaries(mine).slice(0, 5)
    }
  }, [mine, combos])

  const first = playerName?.split(' ')[0]
  const latest = data.recent[0]

  if (mine.length === 0) {
    return (
      <Page title={first ? `Ciao ${first}` : 'Panoramica'}>
        <EmptyState title={hasContext(ctx) ? 'Nessuna sessione con questa classe, auto o pista' : 'Ancora nessuna sessione'}>
          {hasContext(ctx) ? 'Cambia o azzera la scelta in alto.' : 'Quando finisci una sessione in LMU, compare qui da sola.'}
        </EmptyState>
      </Page>
    )
  }

  return (
    <Page
      title={first ? `Ciao ${first}` : 'Panoramica'}
      subtitle={`${plural(data.t.sessions, 'sessione', 'sessioni')}, ${data.t.laps.toLocaleString('it-IT')} giri e ${Math.round(data.t.km).toLocaleString('it-IT')} km su ${plural(data.t.tracks, 'pista', 'piste')} con ${plural(data.t.cars, 'auto', 'auto')}.`}
    >
      {latest && <LastSession ms={latest} />}

      <Section title="Ultimi 30 giorni">
        <div className="grid grid-cols-5 gap-4">
          <StatTile label="Sessioni" value={data.last.sessions} prev={data.prev.sessions} />
          <StatTile label="Giri" value={data.last.laps} prev={data.prev.laps} />
          <StatTile label="Distanza" value={data.last.km} prev={data.prev.km} unit="km" />
          <StatTile label="In pista" value={data.last.hours} prev={data.prev.hours} unit="ore" format={(v) => v.toFixed(1).replace('.', ',')} />
          <StatTile label="Record battuti" value={data.recLast} prev={data.recPrev} />
        </div>
      </Section>

      <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-10">
        <Section title="Sessioni recenti" aside={<Link to="/sessioni" className="link">Tutte le sessioni</Link>}>
          <Stagger className="flex flex-col gap-2.5">
            {data.recent.slice(0, 6).map((ms) => (
              <StaggerItem key={ms.id}>
                <SessionCard ms={ms} pb={combos.get(ms.key)?.bestLap?.time ?? null} record={data.recordIds.has(ms.id)} />
              </StaggerItem>
            ))}
          </Stagger>
        </Section>

        <div className="flex flex-col gap-10">
          <Section title="Record battuti">
            {data.records.length === 0 ? (
              <p className="text-[13px] text-muted">Ancora nessun record migliorato.</p>
            ) : (
              <div className="surface p-2">
                {data.records.map((r, i) => (
                  <Link key={r.session.id} to={sessionPath(r.session.id)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.04]">
                    <motion.span className="h-2 w-2 shrink-0 rounded-full bg-pb" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2 + i * 0.06 }} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13px] font-medium">{r.session.track}</div>
                      <div className="truncate text-[12px] text-faint">
                        {r.session.car}, {fmtDate(r.session.date)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="num text-[13px] font-semibold text-pb">{fmtLap(r.time)}</div>
                      <div className="num text-[12px] text-best">{fmtDelta(-r.improvement)}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Section>

          <Section title="Le tue auto" aside={<Link to="/garage" className="link">Garage</Link>}>
            <div className="grid grid-cols-2 gap-2.5">
              {data.cars.map((c) => (
                <Link key={c.car} to={carPath(c.car)} className="surface surface-hover p-4">
                  <NumberPanel number={c.number} carClass={c.carClass} size="sm" />
                  <div className="display mt-3 line-clamp-2 text-[15px] font-semibold leading-tight">{c.car}</div>
                  <div className="num mt-1 text-[12px] text-faint">{Math.round(c.km).toLocaleString('it-IT')} km</div>
                </Link>
              ))}
            </div>
          </Section>

          <Section title="Piste più guidate" aside={<Link to="/piste" className="link">Tutte le piste</Link>}>
            <div className="surface p-2">
              {data.tracks.map((t) => (
                <Link key={t.track} to={trackPath(t.track)} className="flex items-center gap-3 rounded-xl px-3 py-2 transition-colors hover:bg-white/[0.04]">
                  <span className="grid w-11 shrink-0 place-items-center">
                    <TrackMap venue={t.venue} course={t.track} length={t.sessions[0].session.trackLength} size={40} weight={1.6} draw={false} color="var(--color-muted)" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium">{t.track}</div>
                    <div className="num text-[12px] text-faint">{plural(t.laps, 'giro', 'giri')}</div>
                  </div>
                  <div className="num text-[13px] font-semibold">{fmtLap(t.best?.time)}</div>
                </Link>
              ))}
            </div>
          </Section>
        </div>
      </div>
    </Page>
  )
}
