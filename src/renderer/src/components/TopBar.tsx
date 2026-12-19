import { NavLink } from 'react-router'
import { RefreshCw, Settings } from 'lucide-react'
import { useData } from '../store/data'
import { fmtTime } from '../lib/format'
import logoUrl from '../assets/logo.png'

const NAV = [
  { to: '/', label: 'Panoramica', end: true },
  { to: '/sessioni', label: 'Sessioni', end: false },
  { to: '/piste', label: 'Piste', end: false },
  { to: '/piloti', label: 'Piloti', end: false }
]

export function TopBar() {
  const refreshing = useData((s) => s.refreshing)
  const loadedAt = useData((s) => s.loadedAt)
  const load = useData((s) => s.load)
  return (
    <header className="flex h-14 shrink-0 items-center gap-8 border-b border-ink-800 px-8">
      <div className="flex items-center gap-2.5">
        <img src={logoUrl} alt="" className="h-6 w-6" />
        <span className="text-[14px] font-semibold tracking-[-0.01em]">LMU Lap Tracker</span>
      </div>
      <nav className="flex h-full items-stretch gap-6">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `relative flex items-center text-[14px] transition-colors ${
                isActive ? 'text-fg after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] after:rounded-full after:bg-fg' : 'text-muted hover:text-fg'
              }`
            }
          >
            {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1">
        {loadedAt && (
          <span className="mr-2 text-[12px] text-faint">{refreshing ? 'Aggiornamento…' : `Aggiornato alle ${fmtTime(loadedAt)}`}</span>
        )}
        <button
          type="button"
          onClick={() => void load({ silent: true })}
          disabled={refreshing}
          title="Aggiorna"
          aria-label="Aggiorna"
          className="grid h-8 w-8 place-items-center rounded-lg text-muted transition-colors hover:bg-ink-850 hover:text-fg disabled:opacity-50"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
        </button>
        <NavLink
          to="/impostazioni"
          title="Impostazioni"
          aria-label="Impostazioni"
          className={({ isActive }) =>
            `grid h-8 w-8 place-items-center rounded-lg transition-colors hover:bg-ink-850 hover:text-fg ${isActive ? 'bg-ink-850 text-fg' : 'text-muted'}`
          }
        >
          <Settings size={16} />
        </NavLink>
      </div>
    </header>
  )
}
