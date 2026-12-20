import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { motion } from 'motion/react'
import { useData } from '../store/data'
import { carSummaries, carTracks } from '../lib/catalog'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtLap, fmtRelative, plural } from '../lib/format'
import { trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { NumberPanel } from '../components/NumberPanel'
import { TrackMap } from '../components/TrackMap'
import { SessionCard } from '../components/SessionCard'
import { CountUp, Stagger, StaggerItem } from '../components/Motion'
import { EmptyState } from '../components/EmptyState'

const back = { to: '/garage', label: 'Garage' }

export default function CarDetail() {
  const { car: param = '' } = useParams()
  const car = decodeURIComponent(param)
  const mine = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
  const summary = useMemo(() => carSummaries(mine.filter((m) => m.car === car))[0], [mine, car])
  const tracks = useMemo(() => (summary ? carTracks(summary.sessions) : []), [summary])

  if (!summary) {
    return (
      <Page title={car || 'Auto'} back={back}>
        <EmptyState title="Nessuna sessione con questa auto" />
      </Page>
    )
  }

  const info = classInfo(summary.carClass)
  const races = summary.sessions.filter((s) => s.type === 'R').length
  const recent = [...summary.sessions].reverse().slice(0, 6)

  return (
    <Page
      back={back}
      glow={info.color}
      lead={<NumberPanel number={summary.number} carClass={summary.carClass} size="lg" />}
      title={car}
      subtitle={`${info.label}${summary.team ? `, ${summary.team}` : ''}. Ultima volta ${fmtRelative(summary.lastDate)}.`}
    >
      <div className="grid grid-cols-5 gap-4">
        {[
          { label: 'Sessioni', value: summary.sessions.length },
          { label: 'Gare', value: races },
          { label: 'Giri', value: summary.laps },
          { label: 'Km', value: summary.km },
          { label: 'Ore in pista', value: summary.hours, format: (v: number) => v.toFixed(1).replace('.', ',') }
        ].map((s) => (
          <div key={s.label} className="surface px-5 py-4">
            <div className="text-[12px] text-faint">{s.label}</div>
            <div className="display mt-1 text-[32px] font-bold leading-none">
              <CountUp value={s.value} format={s.format} />
            </div>
          </div>
        ))}
      </div>

      <Section title="Record su ogni pista" aside="Apri una pista per l'andamento e la classifica con questa auto">
        <Stagger className="grid grid-cols-3 gap-4">
          {tracks.map((t) => {
            const combo = [...combos.values()].find((c) => c.car === car && c.track === t.track)
            return (
              <StaggerItem key={t.track}>
                <motion.div whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}>
                  <Link to={trackPath(t.track, car)} className="surface surface-hover group flex h-full items-center gap-4 p-4">
                    <span className="grid h-20 w-24 shrink-0 place-items-center rounded-xl bg-black/20">
                      <TrackMap venue={t.venue} course={t.track} length={t.length} size={76} weight={2} color="var(--color-muted)" className="transition-[filter] group-hover:brightness-150" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="display truncate text-[17px] font-semibold leading-tight">{t.track}</div>
                      <div className="time-xl mt-1.5 text-[24px] text-pb">{fmtLap(t.best?.time)}</div>
                      <div className="mt-1 truncate text-[12px] text-faint">
                        {plural(t.sessions.length, 'sessione', 'sessioni')}
                        {combo?.bestLap ? `, record del ${fmtDate(combo.bestLap.date)}` : ''}
                      </div>
                    </div>
                  </Link>
                </motion.div>
              </StaggerItem>
            )
          })}
        </Stagger>
      </Section>

      <Section title="Sessioni recenti con questa auto">
        <div className="flex flex-col gap-2.5">
          {recent.map((ms) => (
            <SessionCard key={ms.id} ms={ms} pb={combos.get(ms.key)?.bestLap?.time ?? null} from={car} />
          ))}
        </div>
      </Section>
    </Page>
  )
}
