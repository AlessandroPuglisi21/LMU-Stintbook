import { useMemo, useState, type ReactNode } from 'react'
import { Check, ChevronDown, ChevronRight, X } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { carSummaries } from '../lib/catalog'
import { classInfo } from '../lib/classes'
import { trackSummaries } from '../lib/stats'
import { filterContext, hasContext } from '../lib/context'
import { plural } from '../lib/format'
import { Popover, SearchInput, matches } from './Popover'
import { NumberPanel } from './NumberPanel'
import { TrackMap } from './TrackMap'

function Chip({ label, value, color, open, onClick }: { label: string; value: string | null; color?: string; open: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      className={`group flex h-8 max-w-[260px] items-center gap-2 rounded-full pl-3 pr-2.5 text-[13px] transition-colors ${
        value ? 'bg-white/[0.08] text-fg hover:bg-white/[0.11]' : 'text-muted hover:bg-white/[0.05] hover:text-fg'
      } ${open ? 'bg-white/[0.11] text-fg' : ''}`}
    >
      {color && <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} />}
      <span className="text-faint">{label}</span>
      <span className="truncate font-medium">{value ?? 'Tutte'}</span>
      <ChevronDown size={14} className={`shrink-0 text-faint transition-transform ${open ? 'rotate-180' : ''}`} />
    </button>
  )
}

function Option({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[13px] transition-colors hover:bg-white/[0.06] ${selected ? 'bg-white/[0.06] text-fg' : 'text-fg/90'}`}
    >
      {children}
      {selected && <Check size={14} className="ml-auto shrink-0 text-glow" />}
    </button>
  )
}

/** Classe → auto → pista: il filtro che vale in tutte le pagine. */
export function ContextBar() {
  const mine = useData((s) => s.mine)
  const ctx = useUi((s) => s.ctx)
  const setCtx = useUi((s) => s.setCtx)
  const clearCtx = useUi((s) => s.clearCtx)
  const [carQuery, setCarQuery] = useState('')
  const [trackQuery, setTrackQuery] = useState('')

  const classes = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of mine) m.set(s.carClass, (m.get(s.carClass) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => classInfo(a[0]).order - classInfo(b[0]).order)
  }, [mine])
  const cars = useMemo(() => carSummaries(filterContext(mine, ctx, ['car', 'track'])), [mine, ctx])
  const tracks = useMemo(() => trackSummaries(filterContext(mine, ctx, ['track'])), [mine, ctx])
  const scoped = filterContext(mine, ctx)

  return (
    <div data-tour="context" className="flex h-12 shrink-0 items-center gap-1 border-b border-white/[0.05] px-8">
      <span className="mr-2 text-[12px] text-faint">Stai guardando</span>

      <Popover
        width={260}
        trigger={(open, toggle) => (
          <Chip label="Classe" value={ctx.carClass ? classInfo(ctx.carClass).label : null} color={ctx.carClass ? classInfo(ctx.carClass).color : undefined} open={open} onClick={toggle} />
        )}
      >
        {(close) => (
          <div className="p-1.5">
            <Option selected={!ctx.carClass} onClick={() => (setCtx({ carClass: null }), close())}>
              <span className="h-2.5 w-2.5 rounded-full bg-ink-500" /> Tutte le classi
            </Option>
            {classes.map(([c, n]) => (
              <Option
                key={c}
                selected={ctx.carClass === c}
                onClick={() => {
                  const keepCar = ctx.car && mine.some((s) => s.car === ctx.car && s.carClass === c)
                  setCtx({ carClass: c, car: keepCar ? ctx.car : null })
                  close()
                }}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: classInfo(c).color }} />
                <span className="font-medium">{classInfo(c).label}</span>
                <span className="num text-[12px] text-faint">{plural(n, 'sessione', 'sessioni')}</span>
              </Option>
            ))}
          </div>
        )}
      </Popover>

      <ChevronRight size={14} className="text-ink-600" />

      <Popover
        width={360}
        trigger={(open, toggle) => <Chip label="Auto" value={ctx.car} open={open} onClick={toggle} />}
      >
        {(close) => (
          <div>
            <SearchInput value={carQuery} onChange={setCarQuery} placeholder="Cerca un'auto" />
            <div className="max-h-[420px] overflow-y-auto p-1.5">
              <Option selected={!ctx.car} onClick={() => (setCtx({ car: null }), close())}>
                <span className="text-muted">Tutte le auto{ctx.carClass ? ` ${classInfo(ctx.carClass).label}` : ''}</span>
              </Option>
              {cars
                .filter((c) => matches(`${c.car} ${classInfo(c.carClass).label}`, carQuery))
                .map((c) => (
                  <Option
                    key={c.car}
                    selected={ctx.car === c.car}
                    onClick={() => {
                      setCtx({ car: c.car, carClass: c.carClass })
                      setCarQuery('')
                      close()
                    }}
                  >
                    <NumberPanel number={c.number} carClass={c.carClass} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.car}</span>
                      <span className="num block text-[12px] text-faint">
                        {classInfo(c.carClass).label}, {plural(c.sessions.length, 'sessione', 'sessioni')}
                      </span>
                    </span>
                  </Option>
                ))}
            </div>
          </div>
        )}
      </Popover>

      <ChevronRight size={14} className="text-ink-600" />

      <Popover
        width={380}
        trigger={(open, toggle) => <Chip label="Pista" value={ctx.track} open={open} onClick={toggle} />}
      >
        {(close) => (
          <div>
            <SearchInput value={trackQuery} onChange={setTrackQuery} placeholder="Cerca una pista" />
            <div className="max-h-[420px] overflow-y-auto p-1.5">
              <Option selected={!ctx.track} onClick={() => (setCtx({ track: null }), close())}>
                <span className="text-muted">Tutte le piste</span>
              </Option>
              {tracks
                .filter((t) => matches(`${t.track} ${t.venue}`, trackQuery))
                .map((t) => (
                  <Option
                    key={t.track}
                    selected={ctx.track === t.track}
                    onClick={() => {
                      setCtx({ track: t.track })
                      setTrackQuery('')
                      close()
                    }}
                  >
                    <span className="grid w-10 shrink-0 place-items-center">
                      <TrackMap venue={t.venue} course={t.track} length={t.sessions[0].session.trackLength} size={40} weight={1.6} draw={false} color="var(--color-muted)" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.track}</span>
                      <span className="num block text-[12px] text-faint">{plural(t.sessions.length, 'sessione', 'sessioni')}</span>
                    </span>
                  </Option>
                ))}
            </div>
          </div>
        )}
      </Popover>

      {hasContext(ctx) && (
        <>
          <span className="num ml-3 text-[12px] text-faint">{plural(scoped.length, 'sessione', 'sessioni')}</span>
          <button type="button" onClick={clearCtx} className="ml-2 flex h-7 items-center gap-1 rounded-full px-2.5 text-[12px] text-muted transition-colors hover:bg-white/[0.06] hover:text-fg">
            <X size={13} /> Azzera
          </button>
        </>
      )}
    </div>
  )
}
