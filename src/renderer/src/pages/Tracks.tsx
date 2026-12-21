import { useMemo } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { Check, Lock } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { filterContext } from '../lib/context'
import { trackSummaries } from '../lib/stats'
import { MAP_ATTRIBUTION, mainLayout, venueIdOf } from '../lib/trackmaps'
import { DLCS, LMU_TRACKS, dlcName, lmuTrack, ownership, type LmuTrack, type Ownership } from '../lib/lmu'
import { fmtLap, fmtLength, fmtRelative, plural } from '../lib/format'
import { trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { TrackMap, TrackShape } from '../components/TrackMap'
import { Stagger, StaggerItem } from '../components/Motion'
import { EmptyState } from '../components/EmptyState'

/** Etichetta del DLC che contiene la pista; con il lucchetto se non è tuo. */
export function DlcChip({ track, state, className = '' }: { track: LmuTrack; state: Ownership; className?: string }) {
  if (track.dlc === null) return null
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${state === 'locked' ? 'bg-white/[0.05] text-faint' : 'bg-white/[0.08] text-muted'} ${className}`}
      title={state === 'locked' ? `Serve il DLC ${dlcName(track.dlc)}` : `Pista del DLC ${dlcName(track.dlc)}`}
    >
      {state === 'locked' && <Lock size={11} strokeWidth={2.4} />}
      {dlcName(track.dlc)}
    </span>
  )
}

function OtherTrack({ track, state }: { track: LmuTrack; state: Ownership }) {
  const locked = state === 'locked'
  const layout = mainLayout(track.id)
  return (
    <div className={`surface flex h-full flex-col overflow-hidden ${locked ? 'opacity-70' : ''}`}>
      <div className="relative grid h-[150px] place-items-center bg-[radial-gradient(70%_70%_at_50%_40%,rgb(255_255_255/0.03),transparent)]">
        <TrackShape map={layout} size={130} weight={2.4} color={locked ? 'var(--color-faint)' : 'var(--color-muted)'} />
        {locked && (
          <span className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-black/40 text-muted" title="DLC non posseduto">
            <Lock size={14} strokeWidth={2.2} />
          </span>
        )}
        {layout && <span className="num absolute left-4 top-3 text-[11px] text-faint">{fmtLength(layout.length)}</span>}
      </div>
      <div className="flex flex-1 flex-col border-t border-white/[0.05] p-4">
        <div className="display text-[17px] font-semibold leading-tight">{track.name}</div>
        <div className="mt-0.5 truncate text-[12px] text-faint" title={track.official}>
          {track.official}, {track.country}
        </div>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-[12px]">
          {track.dlc === null ? <span className="text-muted">Gioco base</span> : <DlcChip track={track} state={state} />}
          <span className={locked ? 'text-faint' : 'text-muted'}>{locked ? 'Da acquistare' : 'Ancora da provare'}</span>
        </div>
      </div>
    </div>
  )
}

export default function Tracks() {
  const all = useData((s) => s.mine)
  const dlc = useData((s) => s.dlc)
  const ctx = useUi((s) => s.ctx)
  const tracks = useMemo(() => trackSummaries(filterContext(all, ctx, ['track'])), [all, ctx])
  const scope = ctx.car ?? (ctx.carClass ? 'questa classe' : null)

  // Circuiti guidati almeno una volta (con qualsiasi auto): sono tuoi anche se Steam non lo dice.
  const driven = useMemo(() => new Set(all.map((m) => venueIdOf(m.session.trackVenue, m.track)).filter((id): id is string => id !== null)), [all])
  const others = LMU_TRACKS.filter((t) => !driven.has(t.id))
  const dlcStates = DLCS.map((d) => {
    const t = LMU_TRACKS.filter((x) => x.dlc === d.appId)
    return { dlc: d, tracks: t, state: t.length ? ownership(t[0], dlc, t.some((x) => driven.has(x.id))) : ('unknown' as Ownership) }
  })
  const lockedCount = dlcStates.filter((d) => d.state === 'locked').length

  return (
    <Page
      title="Piste"
      subtitle={`${plural(tracks.length, 'pista', 'piste')}${scope ? ` con ${scope}` : ''} su ${LMU_TRACKS.length} di LMU. Apri una pista per record, andamento e classifiche.`}
    >
      {tracks.length === 0 ? (
        <EmptyState title="Nessuna pista con questa scelta">Cambia o azzera la classe o l'auto in alto.</EmptyState>
      ) : (
        <Stagger tour="tracks" className="grid grid-cols-3 gap-4">
          {tracks.map((t) => {
            const len = t.sessions[0].session.trackLength
            const selected = ctx.track === t.track
            const info = lmuTrack(venueIdOf(t.venue, t.track))
            return (
              <StaggerItem key={t.track}>
                <motion.div whileHover={{ y: -4 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }} className="h-full">
                  <Link to={trackPath(t.track, ctx.car ?? undefined)} className={`surface surface-hover group flex h-full flex-col overflow-hidden ${selected ? 'ring-1 ring-glow/40' : ''}`}>
                    <div className="relative grid h-[210px] place-items-center bg-[radial-gradient(70%_70%_at_50%_40%,rgb(255_255_255/0.04),transparent)]">
                      <TrackMap venue={t.venue} course={t.track} length={len} size={190} weight={3} color="var(--color-fg)" className="transition-transform duration-500 group-hover:scale-[1.04]" />
                      <span className="num absolute right-4 top-3 text-[12px] text-faint">{fmtLength(len)}</span>
                      {info && <DlcChip track={info} state="owned" className="absolute left-4 top-3" />}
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

      {others.length > 0 && (
        <Section
          title="Le altre piste di LMU"
          aside={
            dlc === null ? (
              <span>Lettura dei DLC da Steam…</span>
            ) : dlc.detected ? (
              <span>
                {lockedCount === 0 ? 'Hai tutti i DLC con piste' : `Con il lucchetto le piste dei DLC che non hai (${lockedCount} su ${DLCS.length}), secondo Steam`}
              </span>
            ) : (
              <span>Steam non dice quali DLC possiedi: il DLC di ogni pista resta indicato</span>
            )
          }
        >
          {dlc?.detected && (
            <div className="mb-5 flex flex-wrap gap-2">
              {dlcStates.map(({ dlc: d, tracks: ts, state }) => (
                <span
                  key={d.appId}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] ${state === 'locked' ? 'bg-white/[0.03] text-faint' : 'bg-white/[0.07] text-fg'}`}
                >
                  {state === 'locked' ? <Lock size={12} strokeWidth={2.2} /> : <Check size={12} strokeWidth={2.6} className="text-best" />}
                  <span className="font-medium">{d.name}</span>
                  <span className={state === 'locked' ? '' : 'text-muted'}>{ts.map((t) => t.name).join(' e ')}</span>
                </span>
              ))}
            </div>
          )}
          <Stagger className="grid grid-cols-4 gap-4">
            {others.map((t) => (
              <StaggerItem key={t.id}>
                <OtherTrack track={t} state={ownership(t, dlc, false)} />
              </StaggerItem>
            ))}
          </Stagger>
        </Section>
      )}

      <p className="-mt-6 text-[12px] text-faint">Mappe dei tracciati: {MAP_ATTRIBUTION}. Le varianti sono indicative. DLC posseduti letti in sola lettura dalla configurazione locale di Steam.</p>
    </Page>
  )
}
