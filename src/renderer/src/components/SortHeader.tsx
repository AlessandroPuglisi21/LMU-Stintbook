import { ChevronDown, ChevronUp, ChevronsUpDown } from 'lucide-react'

interface SortHeaderProps<K extends string> {
  label: string
  sortKey: K
  current: { key: K; dir: 'asc' | 'desc' }
  onSort: (key: K) => void
  align?: 'left' | 'right'
  className?: string
}

export function SortHeader<K extends string>({ label, sortKey, current, onSort, align = 'left', className = '' }: SortHeaderProps<K>) {
  const active = current.key === sortKey
  const Icon = !active ? ChevronsUpDown : current.dir === 'asc' ? ChevronUp : ChevronDown
  return (
    <th className={`px-3 py-2.5 font-normal ${align === 'right' ? 'text-right' : 'text-left'} ${className}`}
      aria-sort={active ? (current.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex items-center gap-1 transition-colors hover:text-fg ${active ? 'text-fg' : ''} ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        {label}
        <Icon size={12} className={active ? 'text-accent' : 'opacity-50'} />
      </button>
    </th>
  )
}
