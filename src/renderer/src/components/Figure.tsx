import type { ReactNode } from 'react'

interface FigureProps {
  label: string
  value: ReactNode
  note?: ReactNode
  className?: string
}

/** Numero con etichetta: l'etichetta piccola e attenuata, il valore in evidenza. */
export function Figure({ label, value, note, className = '' }: FigureProps) {
  return (
    <div className={`min-w-0 ${className}`}>
      <div className="text-[12px] text-muted">{label}</div>
      <div className="num mt-0.5 truncate text-[20px] font-semibold tracking-[-0.02em] text-fg">{value}</div>
      {note && <div className="mt-0.5 truncate text-[12px] text-faint">{note}</div>}
    </div>
  )
}
