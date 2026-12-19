import type { ReactNode } from 'react'
import type { TimingColor } from '../lib/stats'
import { fmtLap } from '../lib/format'
import { SectorStrip } from './SectorStrip'

interface HeroLapProps {
  label: ReactNode
  time: number | null
  color?: TimingColor
  sectors: Array<number | null>
  sectorColors?: TimingColor[]
  note?: ReactNode
}

const TIME_COLOR: Record<TimingColor, string> = { pb: 't-pb', best: 't-best', slower: 't-slower', none: 'text-fg' }

/** L'elemento forte dell'app: il tempo sul giro grande, con sotto i suoi tre settori. */
export function HeroLap({ label, time, color = 'none', sectors, sectorColors, note }: HeroLapProps) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] text-muted">{label}</div>
      <div className={`time-xl mt-2 text-[68px] ${time === null ? 'text-faint' : TIME_COLOR[color]}`}>{fmtLap(time)}</div>
      {note && <div className="mt-2 text-[14px] text-muted">{note}</div>}
      {time !== null && <SectorStrip className="mt-5 max-w-[440px]" sectors={sectors} colors={sectorColors} height={5} showValues />}
    </div>
  )
}
