import { Bar, BarChart, CartesianGrid, Cell, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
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
  /** Riga in più nel tooltip (es. "Stint 2, dopo la sosta del giro 35"). */
  note?: string
}

/** Riepilogo di un settore calcolato sui giri veri, quando le barre sono blocchi di giri. */
export interface SectorSummary {
  best: number | null
  /** Dove è stato fatto il migliore, es. "giro 234". */
  where: string
  /** Tempo perso in media sui giri puliti. */
  avg: number | null
}

interface Props {
  rows: SectorRow[]
  refLabel: string
  xFormatter?: (x: number) => string
  /** Altezza di ciascuno dei tre grafici. */
  height?: number
  /** Valori da usare per la scala (es. solo giri puliti); di default tutti. */
  scaleValues?: number[]
  /** Cosa è una barra: un giro, una sessione o un blocco di giri (sessioni lunghe). */
  unit?: 'giro' | 'sessione' | 'blocco'
  /** Per settore: migliore e media sui giri veri (con unit="blocco"). */
  summary?: [SectorSummary, SectorSummary, SectorSummary]
}

const fmtLoss = (v: number): string => `${v < 0.0005 ? '0.000' : v.toFixed(3)} s`

/**
 * Un grafico a barre per settore: ogni barra è un giro (o una sessione), alta quanto il tempo perso
 * rispetto al riferimento. La barra verde è il riferimento stesso.
 */
export function SectorDeltaChart({ rows, refLabel, xFormatter, height = 120, scaleValues, unit = 'giro', summary }: Props) {
  const all = (scaleValues && scaleValues.length > 0 ? [...scaleValues] : rows.flatMap((r) => r.d.filter((v): v is number => v !== null))).sort((a, b) => a - b)
  // Stessa scala per i tre settori, sul 90° percentile: un giro molto lento non schiaccia gli altri.
  const p90 = all.length ? all[Math.min(all.length - 1, Math.floor(all.length * 0.9))] : 1
  const hi = Math.max(0.3, Math.ceil(p90 * 1.2 * 10) / 10)
  const fmtX = (v: number): string => (xFormatter ? xFormatter(v) : `${v}`)

  return (
    <div className="flex flex-col gap-6">
      <p className="text-[13px] text-muted">
        {unit === 'blocco' ? (
          <>
            Sessione lunga: ogni barra è un blocco di circa 10 giri, e un blocco non scavalca mai una sosta ai box. Più è alta, più tempo hai perso in media in quel
            settore rispetto al {refLabel}; la barra verde è il blocco più veloce. Contano solo i giri puliti.
          </>
        ) : (
          <>
            Ogni barra è {unit === 'giro' ? 'un giro' : 'una sessione'}: più è alta, più tempo hai perso in quel settore rispetto al {refLabel}, che è la barra verde.
            {unit === 'giro' ? ' Le barre scure sono giri non puliti (1° giro, uscita o ingresso box) e non contano nella media.' : ''}
          </>
        )}{' '}
        Oltre +{hi.toFixed(1)} s la barra si ferma in cima; passa sopra una barra per il tempo esatto.
      </p>
      {[0, 1, 2].map((i) => (
        <SectorBars key={i} sector={i as 0 | 1 | 2} rows={rows} hi={hi} height={height} fmtX={fmtX} unit={unit} summary={summary?.[i]} />
      ))}
    </div>
  )
}

function SectorBars({ sector, rows, hi, height, fmtX, unit, summary }: { sector: 0 | 1 | 2; rows: SectorRow[]; hi: number; height: number; fmtX: (v: number) => string; unit: 'giro' | 'sessione' | 'blocco'; summary?: SectorSummary }) {
  const color = SECTOR_COLORS[sector]
  const withValue = rows.filter((r) => r.d[sector] !== null)
  const best = withValue.reduce<SectorRow | null>((m, r) => (m === null || (r.d[sector] as number) < (m.d[sector] as number) ? r : m), null)
  const clean = withValue.filter((r) => !r.dirty).map((r) => r.d[sector] as number)
  const avg = summary ? summary.avg : clean.length ? clean.reduce((a, b) => a + b, 0) / clean.length : null
  const bestTime = summary ? summary.best : best ? best.t[sector] : null
  const bestWhere = summary ? summary.where : best ? best.title.toLowerCase() : ''
  // Il riferimento ha distacco 0: una barretta minima lo rende visibile.
  const flat = rows.map((r) => {
    const d = r.d[sector]
    return { x: r.x, v: d === null ? null : Math.max(hi * 0.06, Math.min(d, hi)), row: r, tag: best !== null && r === best ? 'migliore' : '' }
  })

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="inline-flex items-center gap-2 text-[14px] font-semibold">
          <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: color }} aria-hidden="true" />
          Settore {sector + 1}
        </span>
        <span className="text-[13px] text-muted">
          {bestTime !== null ? (
            <>
              migliore <span className="num text-fg">{fmtLap(bestTime)}</span> ({bestWhere})
            </>
          ) : (
            'nessun tempo'
          )}
          {avg !== null && (
            <>
              , in media perdi <span className="num text-fg">{fmtLoss(avg)}</span> a {unit === 'sessione' ? 'sessione' : 'giro'}
            </>
          )}
        </span>
      </div>
      <ChartBox height={height}>
        <BarChart data={flat} margin={{ top: 18, right: 16, bottom: 0, left: 4 }} barCategoryGap="18%" maxBarSize={44}>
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
                    { label: unit === 'blocco' ? 'Tempo medio' : 'Tempo', color, value: fmtLap(r.t[sector]) },
                    {
                      label: unit === 'blocco' ? 'Perso in media' : 'Tempo perso',
                      value: d < 0.0005 ? 'nessuno: è il migliore' : `+${fmtLoss(d)}`
                    }
                  ]}
                  note={r.note ?? (r.dirty ? 'Giro non pulito' : undefined)}
                />
              )
            }}
          />
          <Bar dataKey="v" radius={[3, 3, 0, 0]} animationDuration={700} isAnimationActive>
            {flat.map((f) => {
              // Verde: il riferimento (distacco 0) o, se nessuno lo raggiunge, la barra più bassa.
              const isBest = best !== null && f.row === best
              return <Cell key={f.x} fill={isBest ? C.best : color} fillOpacity={isBest ? 1 : f.row.dirty ? 0.3 : 0.85} />
            })}
            <LabelList dataKey="tag" position="top" offset={5} fill={C.best} fontSize={11} fontWeight={600} />
          </Bar>
        </BarChart>
      </ChartBox>
    </div>
  )
}
