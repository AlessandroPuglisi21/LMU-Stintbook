import { CartesianGrid, Line, LineChart, ReferenceLine, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtDelta, fmtLap } from '../lib/format'
import type { TimingColor } from '../lib/stats'
import { axisCommon, C, ChartBox, Legend, niceDomain, rowOf, TipBox } from './common'

export interface LapPoint {
  num: number
  time: number | null
  clean: boolean
  color: TimingColor
  note: string | null
}

interface Row extends LapPoint {
  plot: number | null
  over: boolean
}

interface DotProps {
  cx?: number
  cy?: number
  payload?: Row
  /** Tanti giri (gare di durata): pallini piccoli, altrimenti si coprono a vicenda. */
  dense?: boolean
}

/** Oltre questi giri i pallini diventano piccoli. */
const DENSE_LAPS = 60

function LapDot({ cx, cy, payload, dense = false }: DotProps) {
  if (cx == null || cy == null || !payload || payload.plot == null) return null
  if (payload.over) {
    const w = dense ? 3 : 5
    return <path d={`M${cx - w},${cy + w - 1} L${cx},${cy - w + 1} L${cx + w},${cy + w - 1} Z`} fill="none" stroke={C.muted} strokeWidth={dense ? 1 : 1.5} />
  }
  const fill = payload.color === 'pb' ? C.pb : payload.color === 'best' ? C.best : payload.clean ? C.accent : C.surface
  const stroke = payload.clean || payload.color !== 'none' ? C.surface : C.muted
  const r = payload.color !== 'none' ? (dense ? 4 : 5.5) : dense ? 2 : 4
  return <circle cx={cx} cy={cy} r={r} fill={fill} stroke={stroke} strokeWidth={dense ? 1 : 2} />
}

/** Tempo per giro, con la linea del record personale. I giri molto lenti vanno fuori scala (triangolo in alto). */
export function LapTimesChart({ laps, pb, sessionBest }: { laps: LapPoint[]; pb: number | null; sessionBest: number | null }) {
  const timed = laps.filter((l) => l.time !== null).map((l) => l.time as number)
  const ref = sessionBest ?? Math.min(...timed)
  const cap = ref * 1.07
  const inRange = timed.filter((t) => t <= cap)
  const [lo, hi] = niceDomain([...inRange, ...(pb && pb > ref - 3 ? [pb] : [])])
  const rows: Row[] = laps.map((l) => ({
    ...l,
    plot: l.time === null ? null : Math.min(l.time, hi),
    over: l.time !== null && l.time > hi
  }))

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <Legend
          items={[
            { label: 'Tempo sul giro', color: C.accent },
            ...(pb ? [{ label: 'Record personale', color: C.pb, dashed: true }] : [])
          ]}
        />
      </div>
      <ChartBox height={260}>
        <LineChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: 4 }}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="num" {...axisCommon} tickFormatter={(v: number) => `${v}`} interval="preserveStartEnd" />
          <YAxis {...axisCommon} domain={[lo, hi]} allowDataOverflow tickFormatter={(v: number) => fmtLap(v)} width={64} />
          {pb && pb >= lo && (
            <ReferenceLine y={pb} stroke={C.pb} strokeDasharray="4 4" strokeWidth={1.5}
              label={{ value: `PB ${fmtLap(pb)}`, position: 'insideTopLeft', fill: C.pb, fontSize: 11, fontFamily: 'Inter Variable' }} />
          )}
          <Tooltip
            cursor={{ stroke: C.axis, strokeWidth: 1 }}
            content={({ active, payload }) => {
              const r = active ? rowOf<Row>(payload) : null
              if (!r) return null
              return (
                <TipBox
                  title={`Giro ${r.num}`}
                  rows={[
                    { label: 'Tempo', value: fmtLap(r.time), valueClass: r.color === 'pb' ? 't-pb' : r.color === 'best' ? 't-best' : '' },
                    ...(pb && r.time ? [{ label: 'Dal PB', value: fmtDelta(r.time - pb) }] : [])
                  ]}
                  note={r.note ?? undefined}
                />
              )
            }}
          />
          <Line type="linear" dataKey="plot" stroke={C.accent} strokeOpacity={0.35} strokeWidth={laps.length > DENSE_LAPS ? 1.25 : 2} dot={<LapDot dense={laps.length > DENSE_LAPS} />}
            activeDot={{ r: 6, fill: C.accent, stroke: C.surface, strokeWidth: 2 }} connectNulls={false} animationDuration={700} />
        </LineChart>
      </ChartBox>
    </div>
  )
}
