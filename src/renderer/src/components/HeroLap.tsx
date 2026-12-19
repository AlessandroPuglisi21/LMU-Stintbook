import type { ReactNode } from 'react'
import { motion } from 'motion/react'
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
  size?: number
}

const TIME_COLOR: Record<TimingColor, string> = { pb: 't-pb', best: 't-best', slower: 't-slower', none: 'text-fg' }

/** Il tempo sul giro grande, con sotto i suoi tre settori che si riempiono. */
export function HeroLap({ label, time, color = 'none', sectors, sectorColors, note, size = 88 }: HeroLapProps) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] text-muted">{label}</div>
      <motion.div
        className={`time-xl mt-2 ${time === null ? 'text-faint' : TIME_COLOR[color]}`}
        style={{ fontSize: size, textShadow: color === 'pb' ? '0 0 40px rgb(176 123 255 / 0.35)' : color === 'best' ? '0 0 40px rgb(63 214 142 / 0.25)' : undefined }}
        initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {fmtLap(time)}
      </motion.div>
      {note && <div className="mt-2 text-[14px] text-muted">{note}</div>}
      {time !== null && <SectorStrip className="mt-5 max-w-[460px]" sectors={sectors} colors={sectorColors} height={6} showValues />}
    </div>
  )
}
