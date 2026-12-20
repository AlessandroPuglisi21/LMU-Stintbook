import type { SessionType } from '../lib/types'
import { ALL_CLASSES, classInfo } from '../lib/classes'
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
      <span className="h-[0.92em] w-[3px] rounded-full" style={{ background: info.color }} aria-hidden="true" />
      {info.label}
    </span>
  )
}

/** Legenda dei colori delle classi: un quadratino per ogni classe di LMU. */
export function ClassLegend({ className = '' }: { className?: string }) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[12px] text-muted ${className}`} aria-label="Colori delle classi">
      {ALL_CLASSES.map((c) => (
        <span key={c.id} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: c.color }} />
          {c.label}
        </span>
      ))}
    </div>
  )
}
