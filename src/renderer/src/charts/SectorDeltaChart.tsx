import { CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtDelta, fmtLap } from '../lib/format'
import { axisCommon, C, ChartBox, Legend, rowOf, SECTOR_COLORS, TipBox } from './common'

export interface SectorRow {
  /** Etichetta sull'asse X (numero giro o indice sessione). */
  x: number
  title: string
  /** Distacco dal riferimento, per settore. */
  d: [number | null, number | null, number | null]
  /** Tempi reali dei settori. */
  t: [number | null, number | null, number | null]
}

interface Props {
  rows: SectorRow[]
  refLabel: string
  xFormatter?: (x: number) => string
  height?: number
  /** Valori da usare per la scala (es. solo giri puliti); di default tutti. */
  scaleValues?: number[]
}

/** Settori sullo stesso asse: distacco di ogni settore dal suo riferimento (0 = migliore). */
export function SectorDeltaChart({ rows, refLabel, xFormatter, height = 240, scaleValues }: Props) {
  const all = (scaleValues && scaleValues.length > 0 ? [...scaleValues] : rows.flatMap((r) => r.d.filter((v): v is number => v !== null))).sort((a, b) => a - b)
  // Scala sul 90° percentile per non schiacciare tutto a causa di un giro lento.
  const p90 = all.length ? all[Math.min(all.length - 1, Math.floor(all.length * 0.9))] : 1
  const hi = Math.max(0.5, Math.ceil(p90 * 1.25 * 10) / 10)
  // Valori oltre la scala bloccati sul bordo: il tooltip mostra comunque il distacco reale.
  const clamp = (v: number | null): number | null => (v === null ? null : Math.min(v, hi))
  const flat = rows.map((r) => ({ x: r.x, d1: clamp(r.d[0]), d2: clamp(r.d[1]), d3: clamp(r.d[2]), row: r }))

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-4">
        <span className="label">0 = {refLabel}. Più in alto = più lento. Oltre +{hi.toFixed(1)}s il valore resta sul bordo.</span>
        <Legend items={SECTOR_COLORS.map((c, i) => ({ label: `Settore ${i + 1}`, color: c }))} />
      </div>
      <ChartBox height={height}>
        <LineChart data={flat} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="x" {...axisCommon} tickFormatter={(v: number) => (xFormatter ? xFormatter(v) : `${v}`)} interval="preserveStartEnd" />
          <YAxis {...axisCommon} domain={[0, hi]} allowDataOverflow width={52} tickFormatter={(v: number) => `+${v.toFixed(1)}`} />
          <Tooltip
            cursor={{ stroke: C.axis }}
            content={({ active, payload }) => {
              const r = active ? rowOf<{ row: SectorRow }>(payload)?.row : null
              if (!r) return null
              return (
                <TipBox
                  title={r.title}
                  rows={[0, 1, 2].map((i) => ({
                    label: `S${i + 1}`,
                    color: SECTOR_COLORS[i],
                    value: `${fmtLap(r.t[i])}  ${fmtDelta(r.d[i])}`
                  }))}
                />
              )
            }}
          />
          {(['d1', 'd2', 'd3'] as const).map((k, i) => (
            <Line key={k} dataKey={k} name={`Settore ${i + 1}`} stroke={SECTOR_COLORS[i]} strokeWidth={2} type="linear"
              dot={{ r: 3, fill: SECTOR_COLORS[i], stroke: C.surface, strokeWidth: 1.5 }} activeDot={{ r: 5, stroke: C.surface, strokeWidth: 2 }}
              connectNulls isAnimationActive={false} />
          ))}
        </LineChart>
      </ChartBox>
    </div>
  )
}
