import type { SessionType } from '../lib/types'
import { classInfo } from '../lib/classes'
import { SESSION_TYPE_LABEL } from '../lib/format'

/** Tipo di sessione in parole; la gara risalta, prove e qualifica restano quiete. */
export function TypeLabel({ type }: { type: SessionType }) {
  return <span className={type === 'R' ? 'font-medium text-fg' : 'text-muted'}>{SESSION_TYPE_LABEL[type]}</span>
}

/** Classe dell'auto: trattino colorato + nome. Il colore accompagna, il testo resta neutro. */
export function ClassBadge({ carClass, className = '' }: { carClass: string; className?: string }) {
  const info = classInfo(carClass)
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${className}`}>
      <span className="h-3 w-[3px] rounded-full" style={{ background: info.color }} aria-hidden="true" />
      {info.label}
    </span>
  )
}
