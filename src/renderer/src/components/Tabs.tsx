import { useId } from 'react'
import { motion } from 'motion/react'

export interface TabOption<T extends string> {
  value: T
  label: string
  count?: number
}

/** Schede di pagina con l'indicatore che scivola sotto quella attiva. */
export function Tabs<T extends string>({ value, options, onChange, label }: { value: T; options: TabOption<T>[]; onChange: (v: T) => void; label: string }) {
  const id = useId()
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-white/[0.06]">
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`relative px-3 pb-3 pt-1 text-[14px] transition-colors ${active ? 'text-fg' : 'text-muted hover:text-fg'}`}
          >
            <span className="display text-[15px] font-semibold tracking-[0.01em]">{o.label}</span>
            {o.count !== undefined && <span className="num ml-1.5 text-[12px] text-faint">{o.count}</span>}
            {active && (
              <motion.span
                layoutId={`tab-${id}`}
                className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-glow"
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
              />
            )}
          </button>
        )
      })}
    </div>
  )
}
