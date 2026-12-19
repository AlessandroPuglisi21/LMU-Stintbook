import { ChevronDown } from 'lucide-react'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectGroup {
  label: string
  options: SelectOption[]
}

interface SelectProps {
  label: string
  value: string
  options?: SelectOption[]
  groups?: SelectGroup[]
  onChange: (value: string) => void
  allLabel?: string
  className?: string
}

/** Select nativo, piatto. L'etichetta resta accessibile ma visivamente discreta. */
export function Select({ label, value, options = [], groups, onChange, allLabel, className = '' }: SelectProps) {
  return (
    <label className={`relative block min-w-0 ${className}`}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-8 w-full cursor-pointer appearance-none truncate rounded-lg bg-ink-850 pl-3 pr-8 text-[13px] outline-none transition-colors hover:bg-ink-800 ${
          value ? 'text-fg' : 'text-muted'
        }`}
      >
        {allLabel !== undefined && <option value="">{allLabel}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
        {groups?.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-faint" />
    </label>
  )
}
