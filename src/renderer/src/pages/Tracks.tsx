import { useMemo } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { filterContext } from '../lib/context'
import { trackSummaries } from '../lib/stats'
import { MAP_ATTRIBUTION } from '../lib/trackmaps'
import { fmtLap, fmtLength, fmtRelative, plural } from '../lib/format'
import { trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { TrackMap } from '../components/TrackMap'
import { Stagger, StaggerItem } from '../components/Motion'
import { EmptyState } from '../components/EmptyState'

export default function Tracks() {
  const all = useData((s) => s.mine)
  const ctx = useUi((s) => s.ctx)
  const tracks = useMemo(() => trackSummaries(filterContext(all, ctx, ['track'])), [all, ctx])
  const scope = ctx.car ?? (ctx.carClass ? 'questa classe' : null)

  return (
    <Page
      title="Piste"
      subtitle={`${plural(tracks.length, 'pista', 'piste')}${scope ? ` con ${scope}` : ''}. Apri una pista per record, andamento e classifiche.`}
    >
      {tracks.length === 0 ? (
        <EmptyState title="Nessuna pista con questa scelta">Cambia o azzera la classe o l'auto in alto.</EmptyState>
      ) : (
        <Stagger className="grid grid-cols-3 gap-4">
          {tracks.map((t) => {
            const len = t.sessions[0].session.trackLength
            const selected = ctx.track === t.track
            return (
              <StaggerItem key={t.track}>
                <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} className="h-full">
                  <Link to={trackPath(t.track, ctx.car ?? undefined)} className={`surface surface-hover group flex h-full flex-col overflow-hidden ${selected ? 'ring-1 ring-glow/40' : ''}`}>
                    <div className="relative grid h-[210px] place-items-center bg-[radial-gradient(70%_70%_at_50%_40%,rgb(255_255_255/0.04),transparent)]">
                      <TrackMap venue={t.venue} course={t.track} length={len} size={190} weight={3} color="var(--color-fg)" className="transition-transform duration-500 group-hover:scale-[1.04]" />
                      <span className="num absolute right-4 top-3 text-[12px] text-faint">{fmtLength(len)}</span>
                    </div>
                    <div className="flex flex-1 flex-col border-t border-white/[0.05] p-5">
                      <div className="display text-[20px] font-semibold leading-tight">{t.track}</div>
                      <div className="mt-0.5 truncate text-[12px] text-faint">{t.venue !== t.track ? t.venue : ' '}</div>
                      <div className="mt-4 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] text-faint">Record</div>
                          <div className="time-xl text-[26px] text-pb">{fmtLap(t.best?.time)}</div>
                          <div className="mt-1 truncate text-[12px] text-muted">{t.bestCar ?? ' '}</div>
                        </div>
                        <div className="shrink-0 text-right text-[12px] text-faint">
                          <div className="num">{plural(t.sessions.length, 'sessione', 'sessioni')}</div>
                          <div className="num">{plural(t.laps, 'giro', 'giri')}</div>
                          <div>{fmtRelative(t.lastDate)}</div>
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              </StaggerItem>
            )
          })}
        </Stagger>
      )}
      <p className="-mt-6 text-[12px] text-faint">Mappe dei tracciati: {MAP_ATTRIBUTION}. Le varianti sono indicative.</p>
    </Page>
  )
}
