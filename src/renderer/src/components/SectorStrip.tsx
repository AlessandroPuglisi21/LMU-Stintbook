import { motion } from 'motion/react'
import type { TimingColor } from '../lib/stats'
import { fmtLap } from '../lib/format'

const FILL: Record<TimingColor, string> = {
  pb: 'var(--color-pb)',
  best: 'var(--color-best)',
  slower: 'var(--color-slower)',
  none: 'var(--color-ink-600)'
}

interface SectorStripProps {
  sectors: Array<number | null>
  colors?: TimingColor[]
  className?: string
  height?: number
  showValues?: boolean
  animate?: boolean
}

/**
 * Il giro diviso nei suoi tre settori: ogni segmento largo quanto il tempo del settore,
 * colorato come sulla torre dei tempi. All'apparizione si riempie da sinistra, settore dopo settore.
 */
export function SectorStrip({ sectors, colors, className = '', height = 6, showValues = false, animate = true }: SectorStripProps) {
  const known = sectors.filter((s): s is number => s !== null)
  const fallback = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1
  return (
    <div className={className}>
      <div className="flex gap-[3px]" style={{ height }} aria-hidden="true">
        {sectors.map((s, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-full bg-white/[0.06]"
            style={{ flexGrow: s ?? fallback, flexBasis: 0, outline: s === null ? '1px dashed var(--color-ink-600)' : undefined, outlineOffset: -1 }}
          >
            {s !== null && (
              <motion.div
                className="h-full origin-left rounded-full"
                style={{ background: FILL[colors?.[i] ?? 'none'] }}
                initial={animate ? { scaleX: 0 } : false}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.15 + i * 0.32, ease: [0.4, 0, 0.2, 1] }}
              />
            )}
          </div>
        ))}
      </div>
      {showValues && (
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {sectors.map((s, i) => (
            <div key={i} className="min-w-0 leading-tight">
              <div className="text-[12px] text-faint">Settore {i + 1}</div>
              <span className={`num text-[15px] font-semibold ${colors?.[i] && colors[i] !== 'none' ? `t-${colors[i]}` : 'text-fg'}`}>{fmtLap(s)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
