import type { ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { useData } from '../store/data'
import { fmtTime } from '../lib/format'
import { Button } from './Button'

interface PageProps {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  back?: ReactNode
  children: ReactNode
}

function RefreshControl() {
  const refreshing = useData((s) => s.refreshing)
  const loadedAt = useData((s) => s.loadedAt)
  const load = useData((s) => s.load)
  return (
    <div className="flex items-center gap-3">
      {loadedAt && (
        <span className="label hidden xl:inline">{refreshing ? 'Aggiornamento…' : `Aggiornato alle ${fmtTime(loadedAt)}`}</span>
      )}
      <Button icon={RefreshCw} spin={refreshing} disabled={refreshing} onClick={() => void load({ silent: true })}>
        Aggiorna
      </Button>
    </div>
  )
}

/** Struttura di ogni pagina: intestazione con titolo, azioni e pulsante Aggiorna. */
export function Page({ title, subtitle, actions, back, children }: PageProps) {
  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col px-8 pb-12 pt-6">
      <header className="mb-6 flex items-end justify-between gap-6">
        <div className="min-w-0">
          {back && <div className="mb-2">{back}</div>}
          <h1 className="truncate text-[26px] font-semibold leading-tight tracking-[-0.02em]">{title}</h1>
          {subtitle && <div className="mt-1 text-[13px] text-muted">{subtitle}</div>}
        </div>
        <div className="flex shrink-0 items-end gap-3">
          {actions}
          <RefreshControl />
        </div>
      </header>
      <div className="animate-rise flex flex-col gap-5">{children}</div>
    </div>
  )
}
