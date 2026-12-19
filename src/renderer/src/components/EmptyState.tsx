import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
  compact?: boolean
}

export function EmptyState({ icon: Icon, title, children, action, compact = false }: EmptyStateProps) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'py-8' : 'py-16'}`}>
      <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-ink-800 ring-1 ring-ink-700">
        <Icon size={20} className="text-muted" />
      </div>
      <p className="text-[15px] font-medium text-fg">{title}</p>
      {children && <div className="label mt-1 max-w-sm text-[13px] leading-5">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
