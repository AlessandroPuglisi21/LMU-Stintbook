import { useMemo } from 'react'
import { improvementReport, type ComboRecords } from '../lib/stats'
import { fmtDelta } from '../lib/format'
import { SECTOR_COLORS } from '../charts/common'

/** "Dove migliorare": distacco medio dal miglior settore e variazione rispetto a prima, in parole. */
export function Insights({ combo }: { combo: ComboRecords }) {
  const report = useMemo(() => improvementReport(combo, 3), [combo])
  const maxGap = Math.max(0.1, ...report.sectors.map((s) => s.recentGap ?? 0))
  return (
    <div>
      <div className="flex flex-col gap-2">
        {report.messages.map((m) => (
          <p key={m} className="text-[15px] leading-snug text-fg">
            {m}
          </p>
        ))}
      </div>
      <div className="mt-6 flex flex-col gap-3">
        {report.sectors.map((s) => {
          const weakest = report.weakest?.sector === s.sector && (s.recentGap ?? 0) > 0.005
          return (
            <div key={s.sector} className="grid grid-cols-[84px_1fr_64px_64px] items-center gap-3 text-[13px]">
              <span className="flex items-center gap-1.5 text-muted">
                <span className="h-[3px] w-3 rounded-full" style={{ background: SECTOR_COLORS[s.sector] }} />
                Settore {s.sector + 1}
              </span>
              <div className="h-1 rounded-full bg-ink-800">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${((s.recentGap ?? 0) / maxGap) * 100}%`, background: weakest ? 'var(--color-slower)' : 'var(--color-muted)' }}
                />
              </div>
              <span className="num text-right text-fg">{fmtDelta(s.recentGap)}</span>
              <span className={`num text-right ${s.gain !== null && s.gain > 0.005 ? 't-best' : 'text-faint'}`}>
                {s.gain !== null && Math.abs(s.gain) > 0.005 ? fmtDelta(-s.gain) : ''}
              </span>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-[12px] text-faint">
        Barra: distacco medio dal tuo miglior settore nelle ultime {report.sessionsUsed} sessioni. A destra: variazione rispetto alle sessioni prima.
      </p>
    </div>
  )
}
