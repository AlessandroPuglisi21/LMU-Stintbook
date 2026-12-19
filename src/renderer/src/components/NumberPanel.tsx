import { classInfo } from '../lib/classes'

function textOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#10141b' : '#ffffff'
}

const SIZES = {
  sm: 'h-6 min-w-8 px-1.5 text-[13px] rounded-[6px]',
  md: 'h-9 min-w-12 px-2 text-[20px] rounded-[8px]',
  lg: 'h-16 min-w-22 px-3.5 text-[40px] rounded-[12px]'
} as const

/** Il pannello del numero di gara nel colore della classe, come sulle fiancate al WEC. */
export function NumberPanel({ number, carClass, size = 'md', className = '' }: { number: string | null; carClass: string; size?: keyof typeof SIZES; className?: string }) {
  const color = classInfo(carClass).color
  return (
    <span
      className={`display inline-flex shrink-0 items-center justify-center font-bold leading-none ${SIZES[size]} ${className}`}
      style={{ background: color, color: textOn(color), boxShadow: `0 6px 20px -10px ${color}` }}
      aria-label={number ? `Numero ${number}` : undefined}
    >
      {number || '—'}
    </span>
  )
}
