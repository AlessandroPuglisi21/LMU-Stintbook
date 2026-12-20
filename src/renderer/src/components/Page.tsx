import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { backLabelOf } from '../lib/routes'
import { ChevronLeft } from 'lucide-react'
import { Glow } from './Motion'

interface PageProps {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  back?: { to: string; label: string }
  /** Elemento accanto al titolo (pannello del numero, mappa piccola...). */
  lead?: ReactNode
  /** Colore del bagliore dietro l'intestazione (di solito quello della classe). */
  glow?: string | null
  children: ReactNode
}

export function Page({ title, subtitle, actions, back, lead, glow = null, children }: PageProps) {
  const location = useLocation()
  const navigate = useNavigate()
  // Arrivando da un'altra pagina dell'app si torna lì (cronologia), altrimenti alla pagina madre.
  const fromLabel = backLabelOf(location.state)
  const canGoBack = ((window.history.state as { idx?: number } | null)?.idx ?? 0) > 0
  const viaHistory = fromLabel !== null && canGoBack
  const label = viaHistory ? fromLabel : back?.label
  const to = back?.to ?? '/'
  return (
    <div className="relative isolate">
      <Glow color={glow} className="h-[420px]" />
      <div className="mx-auto w-full max-w-[1280px] px-8 pb-20 pt-7">
        {(back || viaHistory) && (
          <Link
            to={to}
            onClick={(e) => {
              if (!viaHistory) return
              e.preventDefault()
              void navigate(-1)
            }}
            className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted transition-colors hover:text-fg"
          >
            <ChevronLeft size={15} /> {label}
          </Link>
        )}
        <header className="mb-8 flex items-end justify-between gap-6">
          <div className="flex min-w-0 items-center gap-4">
            {lead}
            <div className="min-w-0">
              <h1 className="display truncate text-[34px] font-bold leading-[1.05] tracking-[-0.01em]">{title}</h1>
              {subtitle && <div className="mt-1.5 text-[14px] text-muted">{subtitle}</div>}
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>
        <div className="flex flex-col gap-12">{children}</div>
      </div>
    </div>
  )
}
