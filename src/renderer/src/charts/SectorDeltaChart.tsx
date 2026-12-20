import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from 'recharts'
import { fmtLap } from '../lib/format'
import { axisCommon, C, ChartBox, rowOf, SECTOR_COLORS, TipBox } from './common'

export interface SectorRow {
  /** Etichetta sull'asse X (numero giro o indice sessione). */
  x: number
  title: string
  /** Distacco dal riferimento, per settore. */
  d: [number | null, number | null, number | null]
  /** Tempi reali dei settori. */
  t: [number | null, number | null, number | null]
  /** Giro non pulito (1° giro, box…): barra attenuata e fuori dalla media. */
  dirty?: boolean
}

interface Props {
  rows: SectorRow[]
  refLabel: string
  xFormatter?: (x: number) => string
  /** Altezza di ciascuno dei tre grafici. */
  height?: number
  /** Valori da usare per la scala (es. solo giri puliti); di default tutti. */
  scaleValues?: number[]
  /** "giro" o "sessione": per le frasi. */
  unit?: 'giro' | 'sessione'
}

const fmtLoss = (v: number): string => `${v < 0.0005 ? '0.000' : v.toFixed(3)} s`

/**
 * Un grafico a barre per settore: ogni barra è un giro (o una sessione), alta quanto il tempo perso
 * rispetto al riferimento. La barra verde è il riferimento stesso.
 */
export function SectorDeltaChart({ rows, refLabel, xFormatter, height = 120, scaleValues, unit = 'giro' }: Props) {
  const all = (scaleValues && scaleValues.length > 0 ? [...scaleValues] : rows.flatMap((r) => r.d.filter((v): v is number => v !== null))).sort((a, b) => a - b)
  // Stessa scala per i tre settori, sul 90° percentile: un giro molto lento non schiaccia gli altri.
  const p90 = all.length ? all[Math.min(all.length - 1, Math.floor(all.length * 0.9))] : 1
  const hi = Math.max(0.3, Math.ceil(p90 * 1.2 * 10) / 10)
  const fmtX = (v: number): string => (xFormatter ? xFormatter(v) : `${v}`)

  return (
    <div className="flex flex-col gap-6">
      <p className="text-[13px] text-muted">
        Ogni barra è {unit === 'giro' ? 'un giro' : 'una sessione'}: più è alta, più tempo hai perso in quel settore rispetto al {refLabel}, che è la barra verde.
        {unit === 'giro' ? ' Le barre scure sono giri non puliti (1° giro, uscita o ingresso box) e non contano nella media.' : ''} Oltre +{hi.toFixed(1)} s la barra si
        ferma in cima; passa sopra una barra per il tempo esatto.
      </p>
      {[0, 1, 2].map((i) => (
        <SectorBars key={i} sector={i as 0 | 1 | 2} rows={rows} hi={hi} height={height} fmtX={fmtX} unit={unit} />
      ))}
    </div>
  )
}

function SectorBars({ sector, rows, hi, height, fmtX, unit }: { sector: 0 | 1 | 2; rows: SectorRow[]; hi: number; height: number; fmtX: (v: number) => string; unit: 'giro' | 'sessione' }) {
  const color = SECTOR_COLORS[sector]
  const withValue = rows.filter((r) => r.d[sector] !== null)
  const best = withValue.reduce<SectorRow | null>((m, r) => (m === null || (r.d[sector] as number) < (m.d[sector] as number) ? r : m), null)
  const clean = withValue.filter((r) => !r.dirty).map((r) => r.d[sector] as number)
  const avg = clean.length ? clean.reduce((a, b) => a + b, 0) / clean.length : null
  // Il riferimento ha distacco 0: una barretta minima lo rende visibile.
  const flat = rows.map((r) => {
    const d = r.d[sector]
    return { x: r.x, v: d === null ? null : Math.max(hi * 0.06, Math.min(d, hi)), row: r }
  })

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} aria-hidden="true" />
          Settore {sector + 1}
        </span>
        <span className="text-[13px] text-muted">
          {best ? (
            <>
              migliore <span className="num text-fg">{fmtLap(best.t[sector])}</span> ({best.title.toLowerCase()})
            </>
          ) : (
            'nessun tempo'
          )}
          {avg !== null && (
            <>
              , in media perdi <span className="num text-fg">{fmtLoss(avg)}</span> a {unit}
            </>
          )}
        </span>
      </div>
      <ChartBox height={height}>
        <BarChart data={flat} margin={{ top: 4, right: 16, bottom: 0, left: 4 }} barCategoryGap="18%" maxBarSize={44}>
          <CartesianGrid stroke={C.grid} vertical={false} />
          <XAxis dataKey="x" {...axisCommon} tickFormatter={fmtX} interval="preserveStartEnd" />
          <YAxis {...axisCommon} domain={[0, hi]} allowDataOverflow width={52} ticks={[0, hi / 2, hi]} tickFormatter={(v: number) => (v === 0 ? '0' : `+${v.toFixed(2)}`)} />
          <Tooltip
            cursor={{ fill: 'rgb(255 255 255 / 0.04)' }}
            content={({ active, payload }) => {
              const r = active ? rowOf<{ row: SectorRow }>(payload)?.row : null
              if (!r || r.d[sector] === null) return null
              const d = r.d[sector] as number
              return (
                <TipBox
                  title={`${r.title}, settore ${sector + 1}`}
                  rows={[
                    { label: 'Tempo', color, value: fmtLap(r.t[sector]) },
                    { label: 'Tempo perso', value: d < 0.0005 ? 'nessuno: è il migliore' : `+${fmtLoss(d)}` }
                  ]}
                  note={r.dirty ? 'Giro non pulito' : undefined}
                />
              )
            }}
          />
          <Bar dataKey="v" radius={[3, 3, 0, 0]} animationDuration={700} isAnimationActive>
            {flat.map((f) => {
              const d = f.row.d[sector]
              const isBest = d !== null && d < 0.0005
              return <Cell key={f.x} fill={isBest ? C.best : color} fillOpacity={isBest ? 1 : f.row.dirty ? 0.3 : 0.85} />
            })}
          </Bar>
        </BarChart>
      </ChartBox>
    </div>
  )
}
