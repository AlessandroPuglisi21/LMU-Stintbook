import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { axisCommon, C, ChartBox, Legend, rowOf, TipBox } from './common'

export interface SeriesDef {
  key: string
  label: string
  color: string
}

export type MultiRow = { x: number; title: string } & Record<string, number | string | null>

interface Props {
  rows: MultiRow[]
  series: SeriesDef[]
  yFormatter: (v: number) => string
  valueFormatter?: (v: number) => string
  /** Dominio dell'asse Y: numeri o espressioni di Recharts ('auto', 'dataMin - 0.5', ...). */
  domain?: [number | string, number | string]
  height?: number
  xFormatter?: (x: number) => string
  hint?: string
  dots?: boolean
  yWidth?: number
}

/** Più serie con la stessa unità sullo stesso asse (es. usura delle 4 gomme). */
export function MultiLineChart({ rows, series, yFormatter, valueFormatter, domain = ['auto', 'auto'], height = 220, xFormatter, hint, dots = false, yWidth = 52 }: Props) {
  const fmt = valueFormatter ?? yFormatter
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <span className="label">{hint}</span>
        {series.length > 1 && <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
      </div>
      <ChartBox height={height}>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="x" {...axisCommon} tickFormatter={(v: number) => (xFormatter ? xFormatter(v) : `${v}`)} interval="preserveStartEnd" />
          <YAxis {...axisCommon} domain={domain} width={yWidth} tickFormatter={yFormatter} />
          <Tooltip
            cursor={{ stroke: C.axis }}
            content={({ active, payload }) => {
              const r = active ? rowOf<MultiRow>(payload) : null
              if (!r) return null
              return (
                <TipBox
                  title={r.title}
                  rows={series.map((s) => {
                    const v = r[s.key]
                    return { label: s.label, color: s.color, value: typeof v === 'number' ? fmt(v) : '—' }
                  })}
                />
              )
            }}
          />
          {series.map((s) => (
            <Line key={s.key} dataKey={s.key} name={s.label} stroke={s.color} strokeWidth={2} type="linear"
              dot={dots ? { r: 3.5, fill: s.color, stroke: C.surface, strokeWidth: 1.5 } : false} activeDot={{ r: 5, stroke: C.surface, strokeWidth: 2 }} connectNulls isAnimationActive={false} />
          ))}
        </LineChart>
      </ChartBox>
    </div>
  )
}
