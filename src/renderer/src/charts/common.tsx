import type { ReactNode } from 'react'
import { ResponsiveContainer } from 'recharts'

/** Palette categoriale validata (dataviz validator, modalità scura su #141B25). */
export const SERIES = ['#338ced', '#e76624', '#00a888', '#d28e05'] as const
export const SECTOR_COLORS = [SERIES[0], SERIES[1], SERIES[2]] as const

export const C = {
  grid: '#1f2938',
  axis: '#263244',
  tick: '#8592a6',
  pb: '#b36bff',
  best: '#2bd67b',
  accent: '#38c8f0',
  muted: '#5c6a80',
  surface: '#141b25'
}

export const tickStyle = { fill: C.tick, fontSize: 11, fontFamily: 'JetBrains Mono, monospace' }
export const textTickStyle = { fill: C.tick, fontSize: 11, fontFamily: 'Inter Variable, sans-serif' }

export const axisCommon = {
  stroke: C.axis,
  tickLine: false,
  axisLine: { stroke: C.axis },
  tick: tickStyle,
  minTickGap: 18
} as const

export function ChartBox({ height = 260, children }: { height?: number; children: ReactNode }) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        {children as React.ReactElement}
      </ResponsiveContainer>
    </div>
  )
}

export interface TipRow {
  label: string
  value: string
  color?: string
  /** Classe di colore per il valore (es. t-pb). */
  valueClass?: string
}

export function TipBox({ title, rows, note }: { title: ReactNode; rows: TipRow[]; note?: ReactNode }) {
  return (
    <div className="min-w-[180px] rounded-lg border border-ink-600 bg-ink-850/95 px-3 py-2.5 shadow-[0_10px_30px_-10px_rgba(0,0,0,0.8)] backdrop-blur-sm">
      <div className="mb-1.5 text-[12px] font-medium text-fg">{title}</div>
      <div className="flex flex-col gap-1">
        {rows.map((r) => (
          <div key={r.label} className="flex items-center justify-between gap-4 text-[12px]">
            <span className="flex items-center gap-1.5 text-muted">
              {r.color && <span className="h-[3px] w-3 rounded-full" style={{ background: r.color }} />}
              {r.label}
            </span>
            <span className={`num text-fg ${r.valueClass ?? ''}`}>{r.value}</span>
          </div>
        ))}
      </div>
      {note && <div className="mt-1.5 border-t border-ink-700 pt-1.5 text-[11px] text-muted">{note}</div>}
    </div>
  )
}

/** Legenda HTML compatta (il testo resta nei colori del testo; il segno porta il colore). */
export function Legend({ items }: { items: Array<{ label: string; color: string; dashed?: boolean }> }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5 text-[12px] text-muted">
          <svg width="16" height="6" aria-hidden="true">
            <line x1="1" y1="3" x2="15" y2="3" stroke={i.color} strokeWidth="2" strokeDasharray={i.dashed ? '3 3' : undefined} strokeLinecap="round" />
          </svg>
          {i.label}
        </span>
      ))}
    </div>
  )
}

/** Estrae la riga dati dal payload del tooltip di Recharts. */
export function rowOf<T>(payload: ReadonlyArray<{ payload?: unknown }> | undefined): T | null {
  const p = payload?.[0]?.payload
  return p ? (p as T) : null
}

export function niceDomain(values: number[], pad = 0.3): [number, number] {
  if (values.length === 0) return [0, 1]
  const min = Math.min(...values)
  const max = Math.max(...values)
  return [Math.floor((min - pad) * 2) / 2, Math.ceil((max + pad) * 2) / 2]
}
