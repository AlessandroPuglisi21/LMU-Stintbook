import { ChevronDown, ChevronUp } from 'lucide-react'

interface SortHeaderProps<K extends string> {
  label: string
  sortKey: K
  current: { key: K; dir: 'asc' | 'desc' }
  onSort: (key: K) => void
  align?: 'left' | 'right'
}

export function SortHeader<K extends string>({ label, sortKey, current, onSort, align = 'left' }: SortHeaderProps<K>) {
  const active = current.key === sortKey
  const Icon = current.dir === 'asc' ? ChevronUp : ChevronDown
  return (
    <th className={align === 'right' ? 'text-right' : 'text-left'} aria-sort={active ? (current.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 transition-colors hover:text-fg ${active ? 'text-fg' : ''} ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        {label}
        {active && <Icon size={12} />}
      </button>
    </th>
  )
}
