import { ChevronDown } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
}

interface SelectProps {
  label: string
  value: string
  options: SelectOption[]
  onChange: (value: string) => void
  allLabel?: string
  className?: string
}

/** Select nativo con stile scuro ed etichetta sopra. */
export function Select({ label, value, options, onChange, allLabel, className = '' }: SelectProps) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="label">{label}</span>
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`h-9 w-full cursor-pointer appearance-none truncate rounded-lg border bg-ink-850 pl-3 pr-8 text-[13px] outline-none transition-colors hover:border-ink-600 focus-visible:border-accent ${
            value ? 'border-accent/50 text-fg' : 'border-ink-700 text-fg/85'
          }`}
        >
          {allLabel !== undefined && <option value="">{allLabel}</option>}
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-muted" />
      </span>
    </label>
  )
}
