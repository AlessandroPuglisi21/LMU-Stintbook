import type { TimingColor } from '../lib/stats'
import { fmtLap } from '../lib/format'

const FILL: Record<TimingColor, string> = {
  pb: 'var(--color-pb)',
  best: 'var(--color-best)',
  slower: 'var(--color-slower)',
  none: 'var(--color-ink-700)'
}

interface SectorStripProps {
  sectors: Array<number | null>
  colors?: TimingColor[]
  className?: string
  height?: number
  showValues?: boolean
}

/**
 * La firma visiva dell'app: il giro diviso nei suoi tre settori,
 * ogni segmento largo quanto il tempo del settore e colorato come sulla torre dei tempi.
 */
export function SectorStrip({ sectors, colors, className = '', height = 6, showValues = false }: SectorStripProps) {
  const known = sectors.filter((s): s is number => s !== null)
  const fallback = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 1
  return (
    <div className={className}>
      <div className="flex gap-[2px]" style={{ height }} aria-hidden="true">
        {sectors.map((s, i) => (
          <div
            key={i}
            className="rounded-[2px] transition-colors"
            style={{
              flexGrow: s ?? fallback,
              flexBasis: 0,
              background: s === null ? 'transparent' : FILL[colors?.[i] ?? 'none'],
              outline: s === null ? '1px dashed var(--color-ink-600)' : undefined,
              outlineOffset: -1
            }}
          />
        ))}
      </div>
      {showValues && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {sectors.map((s, i) => (
            <div key={i} className="min-w-0 leading-tight">
              <div className="text-[12px] text-faint">Settore {i + 1}</div>
              <span className={`num text-[14px] font-medium ${colors?.[i] && colors[i] !== 'none' ? `t-${colors[i]}` : 'text-fg'}`}>
                {fmtLap(s)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
