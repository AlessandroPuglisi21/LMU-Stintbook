import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: LucideIcon
  variant?: 'primary' | 'ghost' | 'outline'
  spin?: boolean
  children?: ReactNode
}

const VARIANT = {
  primary: 'bg-accent text-ink-950 hover:bg-[#62d6f5] font-semibold',
  outline: 'border border-ink-700 bg-ink-850 text-fg hover:border-ink-600 hover:bg-ink-800',
  ghost: 'text-muted hover:bg-ink-800 hover:text-fg'
}

export function Button({ icon: Icon, variant = 'outline', spin = false, children, className = '', ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-[13px] transition-colors disabled:cursor-default disabled:opacity-50 ${VARIANT[variant]} ${className}`}
    >
      {Icon && <Icon size={15} className={spin ? 'animate-spin' : ''} />}
      {children}
    </button>
  )
}
