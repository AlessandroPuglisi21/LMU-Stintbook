import { Check, ChevronDown } from 'lucide-react'
import { classInfo } from '../lib/classes'
import { plural } from '../lib/format'
import { Popover } from './Popover'
import { NumberPanel } from './NumberPanel'

export interface CarChoice {
  car: string
  carClass: string
  number: string | null
  sessions: number
}

export const ALL_CARS = 'tutte'
export const CLASS_PREFIX = 'classe:'

/** Scelta tra un'auto, tutte le auto di una classe o tutte le auto. */
export function CarPicker({ value, cars, onChange }: { value: string; cars: CarChoice[]; onChange: (v: string) => void }) {
  const classes = [...new Set(cars.map((c) => c.carClass))].sort((a, b) => classInfo(a).order - classInfo(b).order)
  const selCar = cars.find((c) => c.car === value)
  const selClass = value.startsWith(CLASS_PREFIX) ? value.slice(CLASS_PREFIX.length) : null
  const label = selCar ? selCar.car : selClass ? `Tutte le ${classInfo(selClass).label}` : 'Tutte le auto'

  const Row = ({ v, children, close }: { v: string; children: React.ReactNode; close: () => void }) => (
    <button
      type="button"
      onClick={() => {
        onChange(v)
        close()
      }}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] transition-colors hover:bg-white/[0.06] ${value === v ? 'bg-white/[0.06]' : ''}`}
    >
      {children}
      {value === v && <Check size={14} className="ml-auto shrink-0 text-glow" />}
    </button>
  )

  return (
    <Popover
      width={380}
      align="right"
      trigger={(open, toggle) => (
        <button type="button" onClick={toggle} aria-expanded={open} className="flex h-11 max-w-[380px] items-center gap-3 rounded-2xl bg-white/[0.06] pl-2 pr-3.5 text-[14px] transition-colors hover:bg-white/[0.09]">
          {selCar ? (
            <NumberPanel number={selCar.number} carClass={selCar.carClass} size="sm" />
          ) : (
            <span className="h-6 w-8 rounded-[6px]" style={{ background: selClass ? classInfo(selClass).color : 'var(--color-ink-600)' }} />
          )}
          <span className="truncate font-medium">{label}</span>
          <ChevronDown size={15} className={`shrink-0 text-faint transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      )}
    >
      {(close) => (
        <div className="max-h-[460px] overflow-y-auto p-1.5">
          <Row v={ALL_CARS} close={close}>
            <span className="text-muted">Tutte le auto</span>
          </Row>
          {classes.map((cls) => (
            <div key={cls} className="mt-1.5">
              <div className="flex items-center gap-2 px-3 pb-1 pt-2 text-[12px] text-faint">
                <span className="h-2 w-2 rounded-full" style={{ background: classInfo(cls).color }} />
                {classInfo(cls).label}
              </div>
              {classes.length > 1 && (
                <Row v={CLASS_PREFIX + cls} close={close}>
                  <span className="text-muted">Tutte le {classInfo(cls).label}</span>
                </Row>
              )}
              {cars
                .filter((c) => c.carClass === cls)
                .map((c) => (
                  <Row key={c.car} v={c.car} close={close}>
                    <NumberPanel number={c.number} carClass={c.carClass} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.car}</span>
                      <span className="num block text-[12px] text-faint">{plural(c.sessions, 'sessione', 'sessioni')}</span>
                    </span>
                  </Row>
                ))}
            </div>
          ))}
        </div>
      )}
    </Popover>
  )
}
