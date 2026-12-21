import { useMemo } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { filterContext } from '../lib/context'
import { carSummaries, type CarSummary } from '../lib/catalog'
import { classInfo } from '../lib/classes'
import { fmtRelative, plural } from '../lib/format'
import { carPath } from '../lib/routes'
import { Page } from '../components/Page'
import { NumberPanel } from '../components/NumberPanel'
import { TrackMap } from '../components/TrackMap'
import { Stagger, StaggerItem } from '../components/Motion'
import { EmptyState } from '../components/EmptyState'

function CarCard({ c, selected }: { c: CarSummary; selected: boolean }) {
  const color = classInfo(c.carClass).color
  const trackInfo = c.tracks.slice(0, 4).map((t) => c.sessions.find((s) => s.track === t)!)
  return (
    <motion.div whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}>
      <Link
        to={carPath(c.car)}
        className={`surface surface-hover group relative isolate flex h-full flex-col overflow-hidden p-5 ${selected ? 'ring-1 ring-glow/40' : ''}`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{ background: `radial-gradient(80% 70% at 100% 0%, ${color}22, transparent 70%)` }}
        />
        <div className="flex items-start justify-between gap-3">
          <NumberPanel number={c.number} carClass={c.carClass} />
          <span className="text-[12px] text-faint">{fmtRelative(c.lastDate)}</span>
        </div>
        <div className="display mt-4 text-[22px] font-semibold leading-[1.1]">{c.car}</div>
        {c.team && <div className="mt-1 truncate text-[12px] text-faint">{c.team}</div>}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <div>
            <div className="text-[11px] text-faint">Sessioni</div>
            <div className="display text-[20px] font-bold">{c.sessions.length}</div>
          </div>
          <div>
            <div className="text-[11px] text-faint">Km</div>
            <div className="display text-[20px] font-bold">{Math.round(c.km).toLocaleString('it-IT')}</div>
          </div>
          <div>
            <div className="text-[11px] text-faint">Ore</div>
            <div className="display text-[20px] font-bold">{c.hours.toFixed(1).replace('.', ',')}</div>
          </div>
        </div>
        <div className="mt-auto flex items-center gap-1 pt-5">
          {trackInfo.map((s) => (
            <span key={s.track} title={s.track} className="grid h-10 w-12 place-items-center rounded-lg bg-black/20">
              <TrackMap venue={s.session.trackVenue} course={s.track} length={s.session.trackLength} size={36} weight={1.4} draw={false} color="var(--color-muted)" />
            </span>
          ))}
          {c.tracks.length > 4 && <span className="num ml-1 text-[12px] text-faint">+{c.tracks.length - 4}</span>}
          <span className="ml-auto text-[12px] text-faint">{plural(c.tracks.length, 'pista', 'piste')}</span>
        </div>
      </Link>
    </motion.div>
  )
}

export default function Garage() {
  const all = useData((s) => s.mine)
  const ctx = useUi((s) => s.ctx)
  const cars = useMemo(() => carSummaries(filterContext(all, ctx, ['car'])), [all, ctx])
  const groups = useMemo(() => {
    const m = new Map<string, CarSummary[]>()
    for (const c of cars) {
      const l = m.get(c.carClass)
      if (l) l.push(c)
      else m.set(c.carClass, [c])
    }
    return [...m.entries()].sort((a, b) => classInfo(a[0]).order - classInfo(b[0]).order)
  }, [cars])

  return (
    <Page title="Garage" subtitle={`${plural(cars.length, 'auto guidata', 'auto guidate')} in ${plural(groups.length, 'classe', 'classi')}${ctx.track ? ` a ${ctx.track}` : ''}.`}>
      {cars.length === 0 && <EmptyState title="Nessuna auto con questa scelta">Cambia o azzera la classe o la pista in alto.</EmptyState>}
      {groups.map(([cls, list]) => {
        const info = classInfo(cls)
        return (
          <section key={cls}>
            <header className="mb-4 flex items-center gap-3">
              <span className="h-5 w-1.5 rounded-full" style={{ background: info.color }} />
              <h2 className="display text-[22px] font-bold">{info.label}</h2>
              <span className="num text-[13px] text-faint">
                {plural(list.length, 'auto', 'auto')}, {Math.round(list.reduce((a, c) => a + c.km, 0)).toLocaleString('it-IT')} km
              </span>
            </header>
            <Stagger tour="garage" className="grid grid-cols-3 gap-4">
              {list.map((c) => (
                <StaggerItem key={c.car}>
                  <CarCard c={c} selected={ctx.car === c.car} />
                </StaggerItem>
              ))}
            </Stagger>
          </section>
        )
      })}
    </Page>
  )
}
