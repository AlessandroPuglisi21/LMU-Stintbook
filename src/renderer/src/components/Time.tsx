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

/** Tempo in monospazio con colore della torre dei tempi. */
export function LapTime({ value, color = 'none', className = '' }: LapTimeProps) {
  return <span className={`num ${COLOR_CLASS[color]} ${value == null ? 'text-faint' : ''} ${className}`}>{fmtLap(value)}</span>
}

interface DeltaProps {
  value: number | null | undefined
  /** Se true, un delta negativo (più veloce) è verde e uno positivo attenuato. */
  goodWhenNegative?: boolean
  className?: string
  digits?: number
}

export function Delta({ value, goodWhenNegative = true, className = '', digits = 3 }: DeltaProps) {
  if (value == null || !Number.isFinite(value)) return <span className={`num text-faint ${className}`}>—</span>
  const zero = Math.abs(value) < 0.0005
  const good = goodWhenNegative ? value < 0 : value > 0
  const tone = zero ? 't-pb' : good ? 't-best' : 'text-muted'
  return <span className={`num ${tone} ${className}`}>{zero ? 'PB' : fmtDelta(value, digits)}</span>
}
