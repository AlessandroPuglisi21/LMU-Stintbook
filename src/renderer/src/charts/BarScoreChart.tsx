import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import { axisCommon, C, ChartBox, rowOf, TipBox } from './common'

export interface ScoreRow {
  x: number
  title: string
  value: number | null
  detail: string
}

/** Punteggio 0-100 per sessione (costanza). Una sola serie: niente legenda. */
export function BarScoreChart({ rows, xFormatter }: { rows: ScoreRow[]; xFormatter: (x: number) => string }) {
  return (
    <ChartBox height={220}>
      <BarChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 4 }} barCategoryGap="28%">
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="x" {...axisCommon} tickFormatter={xFormatter} interval="preserveStartEnd" />
        <YAxis {...axisCommon} domain={[0, 100]} width={36} ticks={[0, 25, 50, 75, 100]} />
        <Tooltip
          cursor={{ fill: '#ffffff08' }}
          content={({ active, payload }) => {
            const r = active ? rowOf<ScoreRow>(payload) : null
            if (!r) return null
            return <TipBox title={r.title} rows={[{ label: 'Costanza', value: r.value === null ? '—' : `${r.value}/100` }]} note={r.detail} />
          }}
        />
        <Bar dataKey="value" fill={C.accent} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ChartBox>
  )
}
