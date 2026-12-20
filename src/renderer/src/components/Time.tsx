import type { TimingColor } from '../lib/stats'
import { fmtDelta, fmtLap } from '../lib/format'

const COLOR_CLASS: Record<TimingColor, string> = {
  pb: 't-pb',
  best: 't-best',
  slower: 't-slower',
  none: ''
}

interface LapTimeProps {
  value: number | null | undefined
  color?: TimingColor
  className?: string
}

/** Tempo con cifre tabellari e colore della torre dei tempi. */
export function LapTime({ value, color = 'none', className = '' }: LapTimeProps) {
  return <span className={`num ${COLOR_CLASS[color]} ${value == null ? 'text-faint' : ''} ${className}`}>{fmtLap(value)}</span>
}

/** Distacco dal record: "PB" in viola se è il record, altrimenti +x.xxx attenuato. */
export function Delta({ value, className = '' }: { value: number | null | undefined; className?: string }) {
  if (value == null || !Number.isFinite(value)) return <span className={`num text-faint ${className}`}>—</span>
  if (Math.abs(value) < 0.0005) return <span className={`text-[0.85em] font-semibold tracking-wide t-pb ${className}`}>PB</span>
  return <span className={`num ${value < 0 ? 't-best' : 'text-muted'} ${className}`}>{fmtDelta(value)}</span>
}

/** Differenza tra me e un altro pilota: negativa = sono più veloce (verde), positiva attenuata. */
export function Gap({ value, className = '' }: { value: number | null | undefined; className?: string }) {
  if (value == null || !Number.isFinite(value)) return <span className={`num text-faint ${className}`}>—</span>
  return <span className={`num ${value < -0.0005 ? 't-best' : 'text-muted'} ${className}`}>{fmtDelta(value)}</span>
}
