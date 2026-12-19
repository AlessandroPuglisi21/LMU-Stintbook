import type { ButtonHTMLAttributes, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon?: LucideIcon
  variant?: 'primary' | 'quiet'
  spin?: boolean
  children?: ReactNode
}

const VARIANT = {
  primary: 'bg-fg text-ink-950 hover:bg-white font-medium',
  quiet: 'bg-ink-850 text-fg hover:bg-ink-800'
}

export function Button({ icon: Icon, variant = 'quiet', spin = false, children, className = '', ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`inline-flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] transition-colors disabled:cursor-default disabled:opacity-40 ${VARIANT[variant]} ${className}`}
    >
      {Icon && <Icon size={14} className={spin ? 'animate-spin' : ''} />}
      {children}
    </button>
  )
}
