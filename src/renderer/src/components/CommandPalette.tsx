import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { CarFront, Flag, Gauge, History, Home, RefreshCw, Settings, Users, X, type LucideIcon } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { carSummaries, mapOf } from '../lib/catalog'
import { trackSummaries } from '../lib/stats'
import { buildRivals } from '../lib/field'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtLap, plural, SESSION_TYPE_LABEL } from '../lib/format'
import { carPath, driverPath, sessionPath, trackPath } from '../lib/routes'
import { matches } from './Popover'
import { NumberPanel } from './NumberPanel'
import { TrackMap } from './TrackMap'
import { Helmet } from './Helmet'

interface Item {
  id: string
  group: string
  title: string
  detail?: string
  icon?: LucideIcon
  visual?: ReactNode
  run: () => void
}

const PAGES: Array<{ title: string; to: string; icon: LucideIcon }> = [
  { title: 'Panoramica', to: '/', icon: Home },
  { title: 'Sessioni', to: '/sessioni', icon: History },
  { title: 'Garage', to: '/garage', icon: CarFront },
  { title: 'Piste', to: '/piste', icon: Flag },
  { title: 'Piloti', to: '/piloti', icon: Users },
  { title: 'Impostazioni', to: '/impostazioni', icon: Settings }
]

/** Ricerca rapida (Ctrl+K): piste, auto, piloti, sessioni e azioni, tutto dalla tastiera. */
export function CommandPalette() {
  const open = useUi((s) => s.paletteOpen)
  const setOpen = useUi((s) => s.setPaletteOpen)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen(!useUi.getState().paletteOpen)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setOpen])

  return <AnimatePresence>{open && <Palette onClose={() => setOpen(false)} />}</AnimatePresence>
}

function Palette({ onClose }: { onClose: () => void }) {
  const mine = useData((s) => s.mine)
  const playerName = useData((s) => s.playerName) ?? ''
  const load = useData((s) => s.load)
  const clearCtx = useUi((s) => s.clearCtx)
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const sources = useMemo(
    () => ({
      tracks: trackSummaries(mine),
      cars: carSummaries(mine),
      rivals: buildRivals(mine, playerName).sort((a, b) => b.meetings.length - a.meetings.length),
      sessions: [...mine].reverse()
    }),
    [mine, playerName]
  )

  const items = useMemo(() => {
    const go = (to: string) => () => {
      navigate(to)
      onClose()
    }
    const q = query.trim()
    const out: Item[] = []
    const pages = PAGES.filter((p) => matches(p.title, q))
    for (const p of pages.slice(0, q ? 6 : 0)) out.push({ id: `p-${p.to}`, group: 'Pagine', title: p.title, icon: p.icon, run: go(p.to) })

    const tracks = sources.tracks.filter((t) => matches(`${t.track} ${t.venue}`, q)).slice(0, q ? 6 : 4)
    for (const t of tracks) {
      out.push({
        id: `t-${t.track}`,
        group: 'Piste',
        title: t.track,
        detail: `${plural(t.sessions.length, 'sessione', 'sessioni')}${t.best ? `, record ${fmtLap(t.best.time)}` : ''}`,
        visual: <TrackMap venue={t.venue} course={t.track} length={t.sessions[0].session.trackLength} size={34} weight={1.5} draw={false} color="var(--color-muted)" />,
        run: go(trackPath(t.track))
      })
    }
    const cars = sources.cars.filter((c) => matches(`${c.car} ${classInfo(c.carClass).label}`, q)).slice(0, q ? 6 : 4)
    for (const c of cars) {
      out.push({
        id: `c-${c.car}`,
        group: 'Auto',
        title: c.car,
        detail: `${classInfo(c.carClass).label}, ${plural(c.sessions.length, 'sessione', 'sessioni')}`,
        visual: <NumberPanel number={c.number} carClass={c.carClass} size="sm" />,
        run: go(carPath(c.car))
      })
    }
    if (q) {
      for (const r of sources.rivals.filter((r) => matches(r.name, q)).slice(0, 5)) {
        out.push({ id: `d-${r.name}`, group: 'Piloti', title: r.name, detail: plural(r.meetings.length, 'sessione insieme', 'sessioni insieme'), visual: <Helmet name={r.name} size={26} />, run: go(driverPath(r.name)) })
      }
    }
    const sessions = sources.sessions.filter((s) => matches(`${s.title ?? ''} ${s.track} ${s.car} ${SESSION_TYPE_LABEL[s.type]} ${fmtDate(s.date)} ${classInfo(s.carClass).label}`, q)).slice(0, q ? 6 : 5)
    for (const s of sessions) {
      out.push({
        id: `s-${s.id}`,
        group: q ? 'Sessioni' : 'Sessioni recenti',
        title: s.title ?? `${SESSION_TYPE_LABEL[s.type]} a ${s.track}`,
        detail: `${fmtDate(s.date)}, ${s.car}${s.bestTime !== null ? `, ${fmtLap(s.bestTime)}` : ''}`,
        visual: <TrackMap {...mapOf(s)} size={34} weight={1.5} draw={false} color="var(--color-muted)" />,
        run: go(sessionPath(s.id))
      })
    }
    const actions: Item[] = [
      { id: 'a-refresh', group: 'Azioni', title: 'Aggiorna i dati', icon: RefreshCw, run: () => (void load({ silent: true }), onClose()) },
      { id: 'a-ctx', group: 'Azioni', title: 'Azzera classe, auto e pista', icon: Gauge, run: () => (clearCtx(), onClose()) }
    ]
    out.push(...actions.filter((a) => matches(a.title, q)))
    return out
  }, [query, sources, navigate, onClose, load, clearCtx])

  useEffect(() => setActive(0), [query])
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(items.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      items[active]?.run()
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  let lastGroup = ''
  return (
    <motion.div className="fixed inset-0 z-[60] flex items-start justify-center bg-black/50 pt-[12vh] backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onMouseDown={onClose}>
      <motion.div
        role="dialog"
        aria-label="Ricerca rapida"
        className="w-[620px] overflow-hidden rounded-2xl bg-ink-850 shadow-[0_40px_100px_-30px_rgba(0,0,0,1),0_0_0_1px_rgba(255,255,255,0.08)]"
        initial={{ opacity: 0, y: -12, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center border-b border-white/[0.06] pr-3">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Cerca piste, auto, piloti, sessioni…"
            className="h-14 flex-1 bg-transparent px-5 text-[16px] text-fg outline-none placeholder:text-faint"
          />
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-faint hover:bg-white/[0.06] hover:text-fg" aria-label="Chiudi">
            <X size={16} />
          </button>
        </div>
        <div ref={listRef} className="max-h-[56vh] overflow-y-auto p-2">
          {items.length === 0 && <p className="px-3 py-8 text-center text-[13px] text-muted">Nessun risultato per "{query}"</p>}
          {items.map((it, i) => {
            const header = it.group !== lastGroup ? it.group : null
            lastGroup = it.group
            const Icon = it.icon
            return (
              <div key={it.id}>
                {header && <div className="px-3 pb-1 pt-3 text-[12px] text-faint">{header}</div>}
                <button
                  type="button"
                  data-index={i}
                  onMouseMove={() => setActive(i)}
                  onClick={it.run}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${i === active ? 'bg-white/[0.07]' : ''}`}
                >
                  <span className="grid h-8 w-10 shrink-0 place-items-center text-muted">{it.visual ?? (Icon && <Icon size={17} />)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-fg">{it.title}</span>
                    {it.detail && <span className="block truncate text-[12px] text-faint">{it.detail}</span>}
                  </span>
                  {i === active && <kbd>Invio</kbd>}
                </button>
              </div>
            )
          })}
        </div>
        <div className="flex items-center gap-4 border-t border-white/[0.06] px-4 py-2.5 text-[12px] text-faint">
          <span><kbd>↑</kbd> <kbd>↓</kbd> per scegliere</span>
          <span><kbd>Invio</kbd> per aprire</span>
          <span><kbd>Esc</kbd> per chiudere</span>
        </div>
      </motion.div>
    </motion.div>
  )
}
