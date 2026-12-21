import { NavLink, useLocation } from 'react-router'
import { motion } from 'motion/react'
import { RefreshCw, Search, Settings } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { fmtTime } from '../lib/format'
import logoUrl from '../assets/logo.png'

const NAV = [
  { to: '/', label: 'Panoramica' },
  { to: '/sessioni', label: 'Sessioni' },
  { to: '/garage', label: 'Garage' },
  { to: '/piste', label: 'Piste' },
  { to: '/piloti', label: 'Piloti' }
]

export function TopBar() {
  const refreshing = useData((s) => s.refreshing)
  const loadedAt = useData((s) => s.loadedAt)
  const load = useData((s) => s.load)
  const openPalette = useUi((s) => s.setPaletteOpen)
  const { pathname } = useLocation()
  const activeTo = NAV.filter((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to))).map((n) => n.to)[0]

  return (
    <header className="flex h-14 shrink-0 items-center gap-6 px-6">
      <div className="flex items-center gap-2.5 pr-2">
        <img src={logoUrl} alt="" className="h-7 w-7" />
        <span className="display text-[17px] font-bold tracking-[0.01em]">LMU Stintbook</span>
      </div>
      <nav data-tour="nav" className="flex items-center gap-1">
        {NAV.map((n) => {
          const active = n.to === activeTo
          return (
            <NavLink key={n.to} to={n.to} className={`relative rounded-full px-3.5 py-1.5 text-[14px] transition-colors ${active ? 'text-fg' : 'text-muted hover:text-fg'}`}>
              {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/[0.08]" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span className="relative">{n.label}</span>
            </NavLink>
          )
        })}
      </nav>
      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={() => openPalette(true)}
          data-tour="search"
          className="flex h-9 w-[280px] items-center gap-2.5 rounded-full bg-white/[0.05] px-3.5 text-[13px] text-faint transition-colors hover:bg-white/[0.08] hover:text-muted"
        >
          <Search size={15} />
          <span className="flex-1 text-left">Cerca piste, auto, piloti…</span>
          <kbd>Ctrl K</kbd>
        </button>
        <button
          type="button"
          onClick={() => void load({ silent: true })}
          disabled={refreshing}
          title={loadedAt ? `Aggiornato alle ${fmtTime(loadedAt)}` : 'Aggiorna'}
          aria-label="Aggiorna"
          data-tour="refresh"
          className="grid h-9 w-9 place-items-center rounded-full text-muted transition-colors hover:bg-white/[0.06] hover:text-fg disabled:opacity-60"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
        </button>
        <NavLink
          to="/impostazioni"
          title="Impostazioni"
          aria-label="Impostazioni"
          data-tour="settings"
          className={({ isActive }) => `grid h-9 w-9 place-items-center rounded-full transition-colors hover:bg-white/[0.06] hover:text-fg ${isActive ? 'bg-white/[0.08] text-fg' : 'text-muted'}`}
        >
          <Settings size={16} />
        </NavLink>
        <span className="num pl-1 text-[12px] text-faint" title={__APP_BETA__ ? 'Versione compilata in locale, non ancora pubblicata' : 'Versione installata'}>
          v{__APP_VERSION__}
          {__APP_BETA__ && <span className="ml-1 text-slower/80">(beta)</span>}
        </span>
      </div>
    </header>
  )
}
