import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ChevronLeft } from 'lucide-react'

interface PageProps {
  title: ReactNode
  subtitle?: ReactNode
  actions?: ReactNode
  back?: { to: string; label: string }
  children: ReactNode
}

export function Page({ title, subtitle, actions, back, children }: PageProps) {
  return (
    <div className="mx-auto w-full max-w-[1240px] px-8 pb-16 pt-8">
      {back && (
        <Link to={back.to} className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted hover:text-fg">
          <ChevronLeft size={14} /> {back.label}
        </Link>
      )}
      <header className="mb-8 flex items-end justify-between gap-6">
        <div className="min-w-0">
          <h1 className="truncate text-[26px] font-semibold leading-tight tracking-[-0.025em]">{title}</h1>
          {subtitle && <div className="mt-1 text-[14px] text-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </header>
      <div className="animate-rise flex flex-col gap-12">{children}</div>
    </div>
  )
}
