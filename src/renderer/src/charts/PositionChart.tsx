import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { axisCommon, C, ChartBox, rowOf, TipBox } from './common'

export interface PositionRow {
  num: number
  position: number | null
}

/** Posizione a fine giro: asse invertito, P1 in alto. */
export function PositionChart({ rows, fieldSize }: { rows: PositionRow[]; fieldSize: number }) {
  const max = Math.max(fieldSize, ...rows.map((r) => r.position ?? 1))
  const step = Math.max(1, Math.ceil((max - 1) / 5))
  const ticks = Array.from({ length: Math.floor((max - 1) / step) + 1 }, (_, i) => 1 + i * step)
  return (
    <ChartBox height={220}>
      <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="num" {...axisCommon} interval="preserveStartEnd" />
        <YAxis {...axisCommon} reversed domain={[1, max]} ticks={ticks} interval={0} allowDecimals={false} width={40} tickFormatter={(v: number) => `P${v}`} />
        <Tooltip
          cursor={{ stroke: C.axis }}
          content={({ active, payload }) => {
            const r = active ? rowOf<PositionRow>(payload) : null
            if (!r) return null
            return <TipBox title={`Giro ${r.num}`} rows={[{ label: 'Posizione', value: r.position ? `P${r.position}` : '—' }]} />
          }}
        />
        <Line type="stepAfter" dataKey="position" stroke={C.accent} strokeWidth={2} dot={rows.length > 60 ? false : { r: 3, fill: C.accent, stroke: C.surface, strokeWidth: 1.5 }}
          activeDot={{ r: 5, stroke: C.surface, strokeWidth: 2 }} animationDuration={700} connectNulls />
      </LineChart>
    </ChartBox>
  )
}
