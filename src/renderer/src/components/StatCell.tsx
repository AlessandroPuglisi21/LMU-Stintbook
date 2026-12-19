import type { ReactNode } from 'react'

interface StatCellProps {
  label: string
  value: ReactNode
  unit?: string
  sub?: ReactNode
  className?: string
}

/** Numero importante grande, etichetta piccola e attenuata. */
export function StatCell({ label, value, unit, sub, className = '' }: StatCellProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="label">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="num truncate text-[28px] font-medium leading-none tracking-[-0.03em] text-fg">{value}</span>
        {unit && <span className="text-[13px] text-muted">{unit}</span>}
      </div>
      {sub && <div className="mt-1.5 truncate text-[12px] text-muted">{sub}</div>}
    </div>
  )
}
