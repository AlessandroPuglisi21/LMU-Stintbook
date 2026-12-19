import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtDate, fmtDelta, fmtLap, SESSION_TYPE_LABEL } from '../lib/format'
import type { SessionType } from '../lib/types'
import { axisCommon, C, ChartBox, Legend, niceDomain, rowOf, TipBox } from './common'

export interface ProgressRow {
  x: number
  date: number
  type: SessionType
  sessionBest: number | null
  pb: number | null
  improvement: number | null
}

/** Giro migliore di ogni sessione e linea del PB che scende a gradini. */
export function ProgressChart({ rows, onSelect }: { rows: ProgressRow[]; onSelect?: (index: number) => void }) {
  const values = rows.flatMap((r) => [r.sessionBest, r.pb]).filter((v): v is number => v !== null)
  const best = values.length ? Math.min(...values) : 0
  const [lo, hiRaw] = niceDomain(values.filter((v) => v <= best * 1.05))
  const hi = Math.max(hiRaw, lo + 1)
  // I giri fuori scala restano sul bordo superiore (triangolo), il tooltip mostra il valore vero.
  const data = rows.map((r) => ({ ...r, plot: r.sessionBest === null ? null : Math.min(r.sessionBest, hi) }))
  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Legend items={[{ label: 'Giro migliore della sessione', color: C.accent }, { label: 'Record personale', color: C.pb }]} />
      </div>
      <ChartBox height={280}>
        <LineChart
          data={data}
          margin={{ top: 8, right: 16, bottom: 0, left: 4 }}
          onClick={(state) => {
            const idx = state?.activeTooltipIndex
            if (onSelect && idx != null) onSelect(Number(idx))
          }}
        >
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="x" {...axisCommon} interval="preserveStartEnd" tickFormatter={(i: number) => (rows[i] ? fmtDate(rows[i].date).replace(/ \d{4}$/, '') : '')} />
          <YAxis {...axisCommon} domain={[lo, hi]} allowDataOverflow width={64} tickFormatter={(v: number) => fmtLap(v)} />
          <Tooltip
            cursor={{ stroke: C.axis }}
            content={({ active, payload }) => {
              const r = active ? rowOf<ProgressRow>(payload) : null
              if (!r) return null
              return (
                <TipBox
                  title={`${fmtDate(r.date)}, ${SESSION_TYPE_LABEL[r.type]}`}
                  rows={[
                    { label: 'Giro migliore', color: C.accent, value: fmtLap(r.sessionBest), valueClass: r.improvement ? 't-pb' : '' },
                    { label: 'Record personale', color: C.pb, value: fmtLap(r.pb) },
                    ...(r.sessionBest && r.pb ? [{ label: 'Distacco dal PB', value: fmtDelta(r.sessionBest - r.pb) }] : [])
                  ]}
                  note={r.improvement ? `Nuovo record: ${fmtDelta(-r.improvement)}` : onSelect ? 'Clic per aprire la sessione' : undefined}
                />
              )
            }}
          />
          <Line type="stepAfter" dataKey="pb" stroke={C.pb} strokeWidth={2} dot={false} activeDot={false} connectNulls isAnimationActive={false} />
          <Line type="linear" dataKey="plot" stroke={C.accent} strokeOpacity={0.4} strokeWidth={2} connectNulls isAnimationActive={false}
            dot={(p: { cx?: number; cy?: number; payload?: ProgressRow; index?: number }) => {
              if (p.cx == null || p.cy == null || !p.payload?.sessionBest) return <g key={p.index} />
              const rec = p.payload.improvement !== null || p.payload.pb === p.payload.sessionBest
              if (p.payload.sessionBest > hi) {
                return <path key={p.index} d={`M${p.cx - 5},${p.cy + 4} L${p.cx},${p.cy - 4} L${p.cx + 5},${p.cy + 4} Z`} fill="none" stroke={C.muted} strokeWidth={1.5} />
              }
              return <circle key={p.index} cx={p.cx} cy={p.cy} r={rec ? 5.5 : 4} fill={rec ? C.pb : C.accent} stroke={C.surface} strokeWidth={2} />
            }}
            activeDot={{ r: 6, fill: C.accent, stroke: C.surface, strokeWidth: 2, cursor: 'pointer' }} />
        </LineChart>
      </ChartBox>
    </div>
  )
}
