import { NavLink } from 'react-router'
import { LayoutDashboard, ListOrdered, Route, Settings, TrendingUp, type LucideIcon } from 'lucide-react'
import { useData } from '../store/data'
import iconUrl from '../assets/logo.png'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
  end?: boolean
}

const NAV: NavItem[] = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/sessioni', label: 'Sessioni', icon: ListOrdered },
  { to: '/piste', label: 'Piste', icon: Route },
  { to: '/progressi', label: 'Progressi', icon: TrendingUp }
]

function Item({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        `group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] transition-colors ${
          isActive ? 'bg-ink-800 text-fg' : 'text-muted hover:bg-ink-850 hover:text-fg'
        }`
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={`absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-accent transition-opacity ${
              isActive ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <Icon size={18} className={isActive ? 'text-accent' : ''} />
          {item.label}
        </>
      )}
    </NavLink>
  )
}

export function Sidebar() {
  const player = useData((s) => s.playerName)
  return (
    <aside className="flex w-[224px] shrink-0 flex-col border-r border-ink-700/70 bg-ink-950 px-3 pb-4 pt-5">
      <div className="mb-7 flex items-center gap-2.5 px-2">
        <img src={iconUrl} alt="" className="h-8 w-8" />
        <div className="leading-tight">
          <div className="text-[14px] font-semibold tracking-tight">LMU Lap Tracker</div>
          <div className="text-[11px] text-muted">Le Mans Ultimate</div>
        </div>
      </div>
      <nav className="flex flex-col gap-0.5">
        {NAV.map((n) => (
          <Item key={n.to} item={n} />
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-0.5">
        <Item item={{ to: '/impostazioni', label: 'Impostazioni', icon: Settings }} />
        {player && (
          <div className="mt-3 border-t border-ink-700/70 px-3 pt-3">
            <div className="label">Pilota</div>
            <div className="truncate text-[13px] text-fg/90">{player}</div>
          </div>
        )}
      </div>
    </aside>
  )
}
