import { Link } from 'react-router'
import { useData } from '../store/data'
import type { MySession } from '../lib/stats'
import { myPlacing } from '../lib/field'
import { mapOf } from '../lib/catalog'
import { classInfo } from '../lib/classes'
import { fmtDelta, fmtLap, fmtRelative, fmtTime, SESSION_TYPE_LABEL } from '../lib/format'
import { sessionPath, fromHere } from '../lib/routes'
import { TrackMap } from './TrackMap'
import { NumberPanel } from './NumberPanel'

/** Una sessione come scheda: mappa, pista, auto, giro migliore, distacco dal record e posizione. */
/** `from`: etichetta per tornare qui dalla sessione (es. "Panoramica"). */
export function SessionCard({ ms, pb, record = false, from }: { ms: MySession; pb: number | null; record?: boolean; from?: string }) {
  const playerName = useData((s) => s.playerName) ?? ''
  const placing = myPlacing(ms, playerName)
  const delta = ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null
  const isPb = delta !== null && Math.abs(delta) < 0.0005
  const color = classInfo(ms.carClass).color
  return (
    <Link to={sessionPath(ms.id)} {...(from ? fromHere(from) : {})} className="surface surface-hover group relative flex items-center gap-5 p-4 pr-5">
      <span className="absolute inset-y-4 left-0 w-[3px] rounded-r-full" style={{ background: color }} aria-hidden="true" />
      <div className="grid h-[72px] w-[84px] shrink-0 place-items-center rounded-xl bg-black/20">
        <TrackMap {...mapOf(ms)} size={64} weight={2} draw={false} color="var(--color-muted)" className="transition-[filter] group-hover:brightness-150" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-[12px] text-faint">
          <span className={ms.type === 'R' ? 'font-semibold text-fg' : 'text-muted'}>{SESSION_TYPE_LABEL[ms.type]}</span>
          <span>{fmtRelative(ms.date)}, {fmtTime(ms.date)}</span>
          {ms.title && <span className="truncate">{ms.track}</span>}
          {ms.session.setting === 'Multiplayer' && <span className="rounded-full bg-white/[0.06] px-1.5 py-px text-[11px] text-muted">online</span>}
        </div>
        <div className="display mt-0.5 truncate text-[19px] font-semibold leading-tight">{ms.title ?? ms.track}</div>
        <div className="mt-1 flex items-center gap-2 text-[12px] text-muted">
          <NumberPanel number={ms.me.carNumber} carClass={ms.carClass} size="sm" />
          <span className="truncate">{ms.car}</span>
          <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: color }} />
          <span className="shrink-0">{classInfo(ms.carClass).label}</span>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className={`time-xl text-[26px] ${isPb ? 't-pb' : ms.bestTime === null ? 'text-faint' : 'text-fg'}`}>{fmtLap(ms.bestTime)}</div>
        <div className="num mt-1 text-[12px]">
          {record ? (
            <span className="rounded-full bg-pb/15 px-2 py-0.5 font-semibold text-pb">Nuovo record</span>
          ) : isPb ? (
            <span className="font-semibold text-pb">Record</span>
          ) : delta !== null ? (
            <span className="text-faint">{fmtDelta(delta)} dal record</span>
          ) : (
            <span className="text-faint">{ms.laps.length} giri</span>
          )}
        </div>
      </div>
      <div className="w-16 shrink-0 text-right">
        {placing ? (
          <>
            <div className={`display text-[24px] font-bold leading-none ${placing.pos <= 3 ? 'text-fg' : 'text-muted'}`}>P{placing.pos}</div>
            <div className="num mt-1 text-[11px] text-faint">su {placing.of}</div>
          </>
        ) : (
          <div className="text-[12px] text-faint">senza avversari</div>
        )}
      </div>
    </Link>
  )
}
