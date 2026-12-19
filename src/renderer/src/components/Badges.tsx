import type { SessionType } from '../lib/types'
import { classInfo } from '../lib/classes'
import { SESSION_TYPE_LABEL } from '../lib/format'

const TYPE_STYLE: Record<SessionType, string> = {
  P: 'bg-ink-800 text-muted ring-ink-600',
  Q: 'bg-accent-soft text-accent ring-accent/40',
  R: 'bg-fg text-ink-950 ring-fg',
  W: 'bg-ink-800 text-muted ring-ink-600'
}

export function TypeBadge({ type, long = false }: { type: SessionType; long?: boolean }) {
  return (
    <span
      title={SESSION_TYPE_LABEL[type]}
      className={`inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-[5px] px-1.5 text-[11px] font-bold ring-1 ring-inset ${TYPE_STYLE[type]}`}
    >
      {long ? SESSION_TYPE_LABEL[type] : type}
    </span>
  )
}

export function ClassBadge({ carClass }: { carClass: string }) {
  const info = classInfo(carClass)
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[12px] text-fg/85">
      <span className="h-2.5 w-[3px] rounded-full" style={{ background: info.color }} aria-hidden="true" />
      {info.label}
    </span>
  )
}

export function ClassChip({ carClass }: { carClass: string }) {
  const info = classInfo(carClass)
  return (
    <span
      className="inline-flex items-center rounded-[5px] px-1.5 py-0.5 text-[11px] font-semibold"
      style={{ color: info.color, background: `${info.color}1f`, boxShadow: `inset 0 0 0 1px ${info.color}55` }}
    >
      {info.label}
    </span>
  )
}
