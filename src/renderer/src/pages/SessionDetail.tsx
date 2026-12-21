import { useReplaceParams } from '../lib/nav'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Eye, EyeOff, Pencil } from 'lucide-react'
import { MAX_TITLE_LENGTH } from '@shared/api'
import { Link, useParams } from 'react-router'
import { useData } from '../store/data'
import {
  isCleanLap,
  isTimed,
  lapTimeColor,
  sectorColor,
  sectorOf,
  SECTORS,
  sessionPaceLabel,
  sessionTitle,
  type ComboRecords,
  type MySession
} from '../lib/stats'
import { fmtDateLong, fmtDelta, fmtDuration, fmtLength, fmtPct, fmtSpeed, plural, SESSION_TYPE_LABEL } from '../lib/format'
import { trackPath } from '../lib/routes'
import type { Lap, TrackLimitEvent } from '../lib/types'
import { Page } from '../components/Page'
import { Panel, Section } from '../components/Section'
import { Figure } from '../components/Figure'
import { HeroLap } from '../components/HeroLap'
import { ClassBadge } from '../components/Badges'
import { LapTime } from '../components/Time'
import { Segmented } from '../components/Segmented'
import { EmptyState } from '../components/EmptyState'
import { Standings } from '../components/Standings'
import { TrackMap } from '../components/TrackMap'
import { NumberPanel } from '../components/NumberPanel'
import { Glow } from '../components/Motion'
import { Tabs } from '../components/Tabs'
import { Button } from '../components/Button'
import { Pager, slicePage, usePage, useRowsPerPage } from '../components/Pager'
import { mapOf } from '../lib/catalog'
import { classInfo } from '../lib/classes'
import { carPath } from '../lib/routes'
import { LapTimesChart, type LapPoint } from '../charts/LapTimesChart'
import { SectorDeltaChart, type SectorRow, type SectorSummary } from '../charts/SectorDeltaChart'
import { MultiLineChart, type MultiRow } from '../charts/MultiLineChart'
import { PositionChart } from '../charts/PositionChart'
import { SERIES } from '../charts/common'

/* ---------- helper ---------- */

function avgWear(lap: Lap): number | null {
  if (!lap.wear) return null
  const { fl, fr, rl, rr } = lap.wear
  return 1 - (fl + fr + rl + rr) / 4
}

/** Consumo negativo = rifornimento ai box durante il giro: non è un consumo reale. */
function usedOrNull(v: number | null): number | null {
  return v !== null && v >= 0 ? v : null
}

function lapNote(lap: Lap, ms: MySession): string | null {
  if (lap.aiControlled) return "Guidato dall'IA"
  if (lap.pitIn) return 'Ingresso ai box'
  if (lap.pitOut) return 'Uscita dai box'
  if (!isTimed(lap)) return 'Senza tempo'
  if (lap.num === 1) return 'Primo giro'
  if (ms.bestTime !== null && lap.time > ms.bestTime * 1.07) return 'Oltre il 107%'
  return null
}

const TL_LABEL: Record<string, string> = {
  'Invalid Lap Cut Track': 'giro annullato per taglio',
  'Invalid Lap Off Track': 'giro annullato per uscita di pista',
  Warning: 'avvertimento',
  'Drive Through Penalty': 'drive through'
}
const tlLabel = (t: TrackLimitEvent): string => TL_LABEL[t.resolution] ?? t.resolution

const FINISH_LABEL: Record<string, string> = {
  'Finished Normally': 'al traguardo',
  DNF: 'ritiro',
  DQ: 'squalifica'
}

const pct1 = (v: number): string => `${v.toFixed(1).replace('.', ',')}%`
const pct0 = (v: number): string => `${v.toFixed(v < 10 ? 1 : 0).replace('.', ',')}%`

/* ---------- intestazione ---------- */

function Summary({ ms, combo }: { ms: MySession; combo: ComboRecords | undefined }) {
  const pb = combo?.bestLap?.time ?? null
  const isPb = combo?.bestLap?.sessionId === ms.id
  const best = ms.bestLap
  const sectors = best ? SECTORS.map((i) => sectorOf(best, i)) : [null, null, null]
  const colors = best ? SECTORS.map((i) => sectorColor(best, null, i, ms, combo)) : []
  const me = ms.me

  let note: string | null = null
  if (best) {
    note = isPb
      ? `Giro ${best.num}, record personale con questa auto`
      : `Giro ${best.num}${pb !== null && ms.bestTime !== null ? `, ${fmtDelta(ms.bestTime - pb)} dal record` : ''}`
  }

  const idealGap = ms.ideal !== null && ms.bestTime !== null ? ms.ideal - ms.bestTime : null
  const gaps = SECTORS.map((i) => (sectors[i] !== null && ms.bestSectors[i] !== null ? (sectors[i] as number) - (ms.bestSectors[i] as number) : null))
  const worst = gaps.reduce<number>((acc, g, i) => (g !== null && g > (gaps[acc] ?? -1) ? i : acc), 0)

  return (
    <section className="surface relative isolate grid grid-cols-[minmax(0,1fr)_minmax(0,330px)_280px] items-center gap-10 overflow-hidden p-8">
      <Glow color={classInfo(ms.carClass).color} />
      <HeroLap label="Giro migliore" time={ms.bestTime} color={isPb ? 'pb' : best ? 'best' : 'none'} sectors={sectors} sectorColors={colors} note={note} />
      <div className="grid grid-cols-2 gap-x-8 gap-y-6 pb-1">
        <Figure
          label="Giro ideale"
          value={<LapTime value={ms.ideal} />}
          note={
            idealGap !== null && idealGap < -0.0005
              ? `${fmtDelta(idealGap)}, più che altro in S${worst + 1}`
              : idealGap !== null
                ? 'Uguale al giro migliore'
                : undefined
          }
        />
        <Figure
          label={sessionPaceLabel(ms.type)}
          value={<LapTime value={ms.paceMean} />}
          note={ms.paceMean !== null ? `${ms.cleanLaps.length} giri puliti` : 'Servono 3 giri puliti'}
        />
        <Figure
          label="Costanza"
          value={ms.consistency !== null ? `${ms.consistency}/100` : '—'}
          note={ms.stdev !== null ? `±${ms.stdev.toFixed(3)} s tra i giri puliti` : undefined}
        />
        {ms.type === 'R' ? (
          <Figure
            label="Risultato"
            value={`P${me.classPosition ?? me.position ?? '—'}`}
            note={[
              me.classPosition !== null && me.position !== null && me.classPosition !== me.position ? `in classe, P${me.position} assoluto` : null,
              (me.classGridPos ?? me.gridPos) ? `partenza P${me.classGridPos ?? me.gridPos}` : null,
              FINISH_LABEL[me.finishStatus] ?? null,
              plural(me.pitstops, 'sosta', 'soste')
            ]
              .filter(Boolean)
              .join(', ')}
          />
        ) : (
          <Figure label="Giri" value={ms.laps.length} note={`${ms.validLaps.length} con tempo`} />
        )}
      </div>
      <div className="grid place-items-center">
        <TrackMap {...mapOf(ms)} size={260} weight={3.5} glow={classInfo(ms.carClass).color} />
      </div>
    </section>
  )
}

function Facts({ ms }: { ms: MySession }) {
  const s = ms.session
  const strikes = ms.trackLimitStrikes
  const strikeLaps = [...new Set(strikes.map((t) => t.lap))].sort((a, b) => a - b)
  const kinds = [...new Set(strikes.map(tlLabel))]
  return (
    <section className="grid grid-cols-3 gap-12 text-[13px]">
      <div>
        <div className="text-faint">Sessione</div>
        <p className="mt-1 text-fg/90">
          {ms.laps.length} giri, {ms.km.toFixed(1).replace('.', ',')} km su una pista da {fmtLength(s.trackLength)}.
          {s.minutes ? ` Durata impostata ${s.minutes} min, ${fmtDuration(ms.driveSeconds)} in pista.` : ''}
        </p>
      </div>
      <div>
        <div className="text-faint">Condizioni</div>
        <p className="mt-1 text-fg/90">
          {s.setting === 'Multiplayer' ? `Online${s.serverName ? ` su ${s.serverName}` : ''}` : "Offline contro l'IA"}. Danni{' '}
          {s.damageMult ?? '—'}%, carburante ×{s.fuelMult ?? '—'}, gomme ×{s.tireMult ?? '—'}.
        </p>
      </div>
      <div>
        <div className="text-faint">Limiti della pista e penalità</div>
        {strikes.length === 0 && ms.penalties.length === 0 ? (
          <p className="mt-1 text-fg/90">Nessun avvertimento.</p>
        ) : (
          <p className="mt-1 text-fg/90">
            {strikes.length > 0 && (
              <>
                <span className="t-slower">{strikes.length} segnalazioni</span> ai giri {strikeLaps.join(', ')} ({kinds.join(', ')}).{' '}
              </>
            )}
            {ms.penalties.length > 0 && (
              <span title={ms.penalties.map((p) => p.text).join('\n')} className="cursor-help">
                <span className="text-danger">{ms.penalties.length} messaggi di penalità</span> dal gioco.
              </span>
            )}
          </p>
        )}
      </div>
    </section>
  )
}

/* ---------- grafico con selettore ---------- */

type ChartKind = 'times' | 'sectors' | 'tyres' | 'fuel' | 'position'

/** Oltre questi giri il grafico dei settori raggruppa i giri in blocchi (gare di durata). */
const MAX_SECTOR_BARS = 40
const BLOCK_LAPS = 10

/**
 * Sessioni lunghe: i giri divisi in stint (una sosta ai box chiude uno stint) e ogni stint in blocchi
 * di circa 10 giri. Per ogni blocco il tempo medio di ogni settore sui giri puliti.
 */
function sectorBlocks(ms: MySession): { rows: SectorRow[]; summary: [SectorSummary, SectorSummary, SectorSummary] } {
  const cleanSet = new Set(ms.cleanLaps.map((l) => l.num))
  const stints: Lap[][] = [[]]
  for (const lap of ms.laps) {
    stints[stints.length - 1].push(lap)
    if (lap.pitIn) stints.push([])
  }
  const mean = (v: number[]): number | null => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null)
  const rows: SectorRow[] = []
  stints
    .filter((st) => st.length > 0)
    .forEach((stint, si) => {
      const parts = Math.max(1, Math.round(stint.length / BLOCK_LAPS))
      const size = Math.ceil(stint.length / parts)
      for (let k = 0; k < stint.length; k += size) {
        const block = stint.slice(k, k + size)
        const clean = block.filter((l) => cleanSet.has(l.num))
        const t = SECTORS.map((i) => mean(clean.map((l) => sectorOf(l, i)).filter((v): v is number => v !== null))) as SectorRow['t']
        const first = block[0].num
        const last = block[block.length - 1].num
        rows.push({
          x: first,
          title: first === last ? `Giro ${first}` : `Giri ${first}-${last}`,
          t,
          d: SECTORS.map((i) => (t[i] !== null && ms.bestSectors[i] !== null ? (t[i] as number) - (ms.bestSectors[i] as number) : null)) as SectorRow['d'],
          note: `Stint ${si + 1}, ${plural(clean.length, 'giro pulito', 'giri puliti')} su ${block.length}`
        })
      }
    })
  const summary = SECTORS.map((i) => {
    let bestLap: Lap | null = null
    for (const lap of ms.validLaps) {
      const v = sectorOf(lap, i)
      if (v !== null && (bestLap === null || v < (sectorOf(bestLap, i) as number))) bestLap = lap
    }
    const losses = ms.cleanLaps.map((l) => sectorOf(l, i)).filter((v): v is number => v !== null && ms.bestSectors[i] !== null).map((v) => v - (ms.bestSectors[i] as number))
    return { best: bestLap ? sectorOf(bestLap, i) : null, where: bestLap ? `giro ${bestLap.num}` : '', avg: mean(losses) }
  }) as [SectorSummary, SectorSummary, SectorSummary]
  return { rows, summary }
}

function Charts({ ms, combo }: { ms: MySession; combo: ComboRecords | undefined }) {
  const [kind, setKind] = useState<ChartKind>('times')
  const isRace = ms.type === 'R'

  const data = useMemo(() => {
    const laps: LapPoint[] = ms.laps.map((lap, idx) => ({
      num: lap.num,
      time: lap.time,
      clean: isCleanLap(lap, ms.bestTime),
      color: lapTimeColor(lap, idx > 0 ? ms.laps[idx - 1] : null, ms, combo),
      note: lapNote(lap, ms)
    }))
    const cleanSet = new Set(ms.cleanLaps.map((l) => l.num))
    const sectors: SectorRow[] = ms.validLaps.map((lap) => {
      const t = SECTORS.map((i) => sectorOf(lap, i)) as SectorRow['t']
      return {
        x: lap.num,
        title: `Giro ${lap.num}`,
        dirty: !cleanSet.has(lap.num),
        t,
        d: SECTORS.map((i) =>
          t[i] !== null && ms.bestSectors[i] !== null ? (t[i] as number) - (ms.bestSectors[i] as number) : null
        ) as SectorRow['d']
      }
    })
    const cleanNums = new Set(ms.cleanLaps.map((l) => l.num))
    const sectorScale = sectors.filter((r) => cleanNums.has(r.x)).flatMap((r) => r.d.filter((v): v is number => v !== null))
    const blocks = sectors.length > MAX_SECTOR_BARS ? sectorBlocks(ms) : null
    const wear: MultiRow[] = ms.laps
      .filter((l) => l.wear)
      .map((l) => ({
        x: l.num,
        title: `Giro ${l.num}`,
        fl: l.wear ? (1 - l.wear.fl) * 100 : null,
        fr: l.wear ? (1 - l.wear.fr) * 100 : null,
        rl: l.wear ? (1 - l.wear.rl) * 100 : null,
        rr: l.wear ? (1 - l.wear.rr) * 100 : null
      }))
    const fuel: MultiRow[] = ms.laps
      .filter((l) => l.fuel !== null || l.ve !== null)
      .map((l) => ({ x: l.num, title: `Giro ${l.num}`, fuel: l.fuel !== null ? l.fuel * 100 : null, ve: l.ve !== null ? l.ve * 100 : null }))
    return { laps, sectors, sectorScale, blocks, wear, fuel, hasVe: fuel.some((r) => r.ve !== null) }
  }, [ms, combo])

  const options: Array<{ value: ChartKind; label: string }> = [
    { value: 'times', label: 'Tempi' },
    { value: 'sectors', label: 'Settori' },
    ...(data.wear.length > 0 ? [{ value: 'tyres' as const, label: 'Gomme' }] : []),
    ...(data.fuel.length > 0 ? [{ value: 'fuel' as const, label: data.hasVe ? 'Carburante ed energia' : 'Carburante' }] : []),
    ...(isRace ? [{ value: 'position' as const, label: 'Posizione' }] : [])
  ]

  const hint: Record<ChartKind, string> = {
    times: 'Tempo di ogni giro. Pallino vuoto: giro non pulito. Triangolo: giro fuori scala.',
    sectors: '',
    tyres: 'Battistrada consumato per ogni gomma, 0% = nuova.',
    fuel: 'Quantità rimasta a fine giro, in % del serbatoio.',
    position: `Posizione a fine giro su ${ms.session.drivers.length} vetture.`
  }

  return (
    <Section title="Giro per giro" aside={<Segmented label="Grafico" value={kind} options={options} onChange={setKind} />}>
      <Panel>
        {hint[kind] && <p className="mb-4 text-[13px] text-muted">{hint[kind]}</p>}
        {kind === 'times' &&
          (data.laps.some((l) => l.time !== null) ? (
            <LapTimesChart laps={data.laps} pb={combo?.bestLap?.time ?? null} sessionBest={ms.bestTime} />
          ) : (
            <EmptyState title="Nessun giro con tempo in questa sessione" />
          ))}
        {kind === 'sectors' &&
          (data.sectors.length > 0 ? (
            data.blocks ? (
              <SectorDeltaChart
                rows={data.blocks.rows}
                summary={data.blocks.summary}
                unit="blocco"
                refLabel="tuo miglior settore della sessione"
                xFormatter={(x) => `G${x}`}
              />
            ) : (
              <SectorDeltaChart rows={data.sectors} scaleValues={data.sectorScale} refLabel="tuo miglior settore della sessione" />
            )
          ) : (
            <EmptyState title="Nessun settore cronometrato" />
          ))}
        {kind === 'tyres' && (
          <MultiLineChart
            rows={data.wear}
            series={[
              { key: 'fl', label: 'Anteriore sx', color: SERIES[0] },
              { key: 'fr', label: 'Anteriore dx', color: SERIES[1] },
              { key: 'rl', label: 'Posteriore sx', color: SERIES[2] },
              { key: 'rr', label: 'Posteriore dx', color: SERIES[3] }
            ]}
            yFormatter={pct0}
            valueFormatter={pct1}
            domain={[0, 'auto']}
            height={260}
          />
        )}
        {kind === 'fuel' && (
          <MultiLineChart
            rows={data.fuel}
            series={[
              { key: 'fuel', label: 'Carburante', color: SERIES[0] },
              ...(data.hasVe ? [{ key: 've', label: 'Energia virtuale', color: SERIES[1] }] : [])
            ]}
            yFormatter={pct0}
            valueFormatter={pct1}
            domain={[0, 100]}
            height={260}
          />
        )}
        {kind === 'position' && (
          <PositionChart rows={ms.laps.map((l) => ({ num: l.num, position: l.position }))} fieldSize={ms.session.drivers.length} />
        )}
      </Panel>
    </Section>
  )
}

/* ---------- tabella dei giri ---------- */

/** Oltre questi giri la tabella dei giri si divide in pagine. */
const LAP_TABLE_MAX = 40

function LapTable({ ms, combo }: { ms: MySession; combo: ComboRecords | undefined }) {
  const isRace = ms.type === 'R'
  const strikesByLap = new Map<number, TrackLimitEvent[]>()
  for (const t of ms.trackLimitStrikes) strikesByLap.set(t.lap, [...(strikesByLap.get(t.lap) ?? []), t])

  // In online carburante, energia e usura spesso mancano: niente colonne piene di trattini.
  const hasFuel = ms.laps.some((l) => usedOrNull(l.fuelUsed) !== null)
  const hasVe = ms.laps.some((l) => usedOrNull(l.veUsed) !== null)
  const hasWear = ms.laps.some((l) => avgWear(l) !== null)

  // Gare di durata (centinaia di giri): la tabella si divide in pagine; le sessioni brevi restano intere.
  const tableRef = useRef<HTMLDivElement>(null)
  const paged = ms.laps.length > LAP_TABLE_MAX
  const pageSize = Math.max(25, useRowsPerPage(tableRef, 40, 10, true))
  const [pageParam, setPage] = usePage()
  const indexed = ms.laps.map((lap, idx) => ({ lap, idx }))
  const { items, page } = paged ? slicePage(indexed, pageParam, pageSize) : { items: indexed, page: 1 }

  return (
    <Section
      aside={
        <span className="flex items-center gap-4 text-[12px]">
          <span className="t-pb">record</span>
          <span className="t-best">migliore della sessione</span>
          <span className="t-slower">più lento del precedente</span>
          <span className="text-faint">non pulito</span>
        </span>
      }
    >
      <div ref={tableRef} className="-mx-3">
        <table className="sheet">
          <thead>
            <tr>
              <th className="text-left">Giro</th>
              <th className="text-right">Tempo</th>
              <th className="text-right">S1</th>
              <th className="text-right">S2</th>
              <th className="text-right">S3</th>
              <th className="text-right">Vel. max</th>
              {hasFuel && <th className="text-right">Carburante</th>}
              {hasVe && <th className="text-right">Energia</th>}
              <th className="text-left">Mescola</th>
              {hasWear && (
                <th className="text-right" title="Media delle quattro gomme, 0% = nuove">
                  Usura gomme
                </th>
              )}
              {isRace && <th className="text-right">Pos.</th>}
              <th className="text-left">Note</th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ lap, idx }) => {
              const prev = idx > 0 ? ms.laps[idx - 1] : null
              const clean = isCleanLap(lap, ms.bestTime)
              const tc = lapTimeColor(lap, prev, ms, combo)
              const strikes = strikesByLap.get(lap.num)
              const compound =
                lap.frontCompound === lap.rearCompound ? lap.frontCompound : `${lap.frontCompound ?? '—'} / ${lap.rearCompound ?? '—'}`
              const note = [lapNote(lap, ms), strikes ? strikes.map(tlLabel).join(', ') : null].filter(Boolean).join(', ')
              return (
                <tr key={lap.num} className={clean ? 'text-fg' : 'text-faint'}>
                  <td className="num">{lap.num}</td>
                  <td className="text-right">
                    <LapTime value={lap.time} color={!clean && tc === 'slower' ? 'none' : tc} className="font-semibold" />
                  </td>
                  {SECTORS.map((i) => {
                    const sc = sectorColor(lap, prev, i, ms, combo)
                    return (
                      <td key={i} className="text-right">
                        <LapTime value={sectorOf(lap, i)} color={!clean && sc === 'slower' ? 'none' : sc} />
                      </td>
                    )
                  })}
                  <td className="num text-right">{fmtSpeed(lap.topSpeed)}</td>
                  {hasFuel && <td className="num text-right">{fmtPct(usedOrNull(lap.fuelUsed))}</td>}
                  {hasVe && <td className="num text-right">{fmtPct(usedOrNull(lap.veUsed))}</td>}
                  <td>{compound ?? '—'}</td>
                  {hasWear && <td className="num text-right">{fmtPct(avgWear(lap))}</td>}
                  {isRace && <td className="num text-right">{lap.position ? `P${lap.position}` : '—'}</td>}
                  <td className={`max-w-[220px] truncate text-[12px] ${strikes ? 't-slower' : ''}`} title={note}>
                    {note}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {paged && (
          <div className="px-3">
            <Pager page={page} pageSize={pageSize} total={ms.laps.length} onPage={setPage} noun={['giro', 'giri']} />
          </div>
        )}
      </div>
    </Section>
  )
}

/* ---------- titolo e azioni ---------- */

/** Campo del titolo al posto dell'intestazione: Invio salva, Esc annulla, vuoto torna al titolo automatico. */
function TitleEditor({ ms, onDone }: { ms: MySession; onDone: () => void }) {
  const setSessionTitle = useData((s) => s.setSessionTitle)
  const [value, setValue] = useState(ms.title ?? '')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    ref.current?.focus()
    ref.current?.select()
  }, [])
  // Invio, Esc e perdita del focus possono arrivare insieme: si agisce una volta sola.
  const finished = useRef(false)
  const save = async (): Promise<void> => {
    if (finished.current) return
    finished.current = true
    if (value.trim() !== (ms.title ?? '')) await setSessionTitle(ms.id, value)
    onDone()
  }
  const cancel = (): void => {
    finished.current = true
    onDone()
  }
  return (
    <input
      ref={ref}
      value={value}
      maxLength={MAX_TITLE_LENGTH}
      placeholder={`${SESSION_TYPE_LABEL[ms.type]} a ${ms.track}`}
      aria-label="Titolo della sessione"
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') void save()
        if (e.key === 'Escape') cancel()
      }}
      onBlur={() => void save()}
      className="display w-full min-w-[420px] rounded-lg bg-ink-850 px-3 py-1 text-[30px] font-bold leading-tight text-fg outline-none ring-1 ring-glow/40 placeholder:text-faint"
    />
  )
}

/* ---------- pagina ---------- */


type SessionTab = 'riepilogo' | 'classifica' | 'giri'

export default function SessionDetail() {
  const { id = '' } = useParams()
  const ms = useData((s) => s.byId.get(decodeURIComponent(id)))
  const combo = useData((s) => (ms ? s.combos.get(ms.key) : undefined))
  const back = { to: '/sessioni', label: 'Sessioni' }
  // La scheda sta nell'indirizzo: tornando indietro da un pilota si ritrova la classifica.
  const [params, updateParams] = useReplaceParams()
  const tabParam = params.get('scheda')
  // In giocatore singolo senza altre vetture in pista la classifica non dice niente: prima i giri.
  const alone = ms ? ms.session.setting !== 'Multiplayer' && ms.session.drivers.filter((d) => d.laps.length > 0).length <= 1 : false
  const firstTab: SessionTab = alone ? 'giri' : 'classifica'
  const tab: SessionTab = tabParam === 'riepilogo' || tabParam === 'giri' || tabParam === 'classifica' ? tabParam : firstTab
  const setTab = (t: SessionTab): void => updateParams((next) => (t === firstTab ? next.delete('scheda') : next.set('scheda', t)))
  const [editing, setEditing] = useState(false)
  const isHidden = useData((s) => (ms ? s.settings?.hiddenSessions.includes(ms.id) ?? false : false))
  const setSessionHidden = useData((s) => s.setSessionHidden)
  const showToast = useData((s) => s.showToast)

  if (!ms) {
    return (
      <Page title="Sessione non trovata" back={back}>
        <EmptyState title="Questa sessione non è più disponibile">
          Il file potrebbe essere stato spostato o ignorato. Controlla l'elenco nelle impostazioni.
        </EmptyState>
      </Page>
    )
  }

  const s = ms.session
  return (
    <Page
      back={back}
      lead={<NumberPanel number={ms.me.carNumber} carClass={ms.carClass} size="lg" />}
      title={editing ? <TitleEditor ms={ms} onDone={() => setEditing(false)} /> : sessionTitle(ms)}
      subtitle={
        <span className="flex flex-wrap items-center gap-x-1.5">
          {ms.title && <span>{SESSION_TYPE_LABEL[ms.type]} a {ms.track},</span>}
          <span>{fmtDateLong(ms.date)}.</span>
          <Link to={carPath(ms.car)} className="text-fg hover:underline">
            {ms.car}
          </Link>
          <ClassBadge carClass={ms.carClass} className="ml-1" />
        </span>
      }
      actions={
        <div className="flex flex-col items-end gap-3">
          <div className="flex items-center gap-2">
            <Button icon={Pencil} onClick={() => setEditing(true)} disabled={editing}>
              {ms.title ? 'Rinomina' : 'Aggiungi un titolo'}
            </Button>
            <Button
              icon={isHidden ? Eye : EyeOff}
              onClick={() => {
                void setSessionHidden(ms.id, !isHidden)
                showToast(
                  isHidden
                    ? { title: 'Sessione ripristinata', detail: 'Conta di nuovo nei record e nelle statistiche.' }
                    : { title: 'Sessione nascosta', detail: 'Il file resta nella cartella. La ritrovi in Impostazioni.', to: '/impostazioni' }
                )
              }}
              title={isHidden ? undefined : 'Toglie la sessione da elenchi, record e statistiche. Il file non viene toccato.'}
            >
              {isHidden ? 'Ripristina' : 'Nascondi'}
            </Button>
          </div>
          <Link to={trackPath(ms.track, ms.car)} className="link text-[13px]">
            Record e progressi su questa pista
          </Link>
        </div>
      }
    >
      {isHidden && (
        <div className="surface flex items-center justify-between gap-4 px-5 py-3.5 text-[14px]">
          <span className="flex items-center gap-2.5 text-muted">
            <EyeOff size={16} className="text-faint" />
            Sessione nascosta: non compare negli elenchi e non conta nei record e nelle statistiche. Il file è ancora nella cartella.
          </span>
          <Button icon={Eye} variant="primary" onClick={() => void setSessionHidden(ms.id, false)}>
            Ripristina
          </Button>
        </div>
      )}
      <div data-tour="session-summary">
        <Summary ms={ms} combo={combo} />
      </div>
      <div className="flex flex-col gap-8">
        <Tabs
          label="Sezioni della sessione"
          value={tab}
          onChange={setTab}
          options={[
            ...(alone
              ? [
                  { value: 'giri' as const, label: 'Giri', count: ms.laps.length },
                  { value: 'classifica' as const, label: 'Classifica', count: s.drivers.filter((d) => d.laps.length > 0).length }
                ]
              : [
                  { value: 'classifica' as const, label: 'Classifica', count: s.drivers.filter((d) => d.laps.length > 0).length },
                  { value: 'giri' as const, label: 'Giri', count: ms.laps.length }
                ]),
            { value: 'riepilogo', label: 'Riepilogo' }
          ]}
        />
        {tab === 'riepilogo' && (
          <div data-tour="session-charts" className="flex flex-col gap-8">
            <Facts ms={ms} />
            <Charts ms={ms} combo={combo} />
          </div>
        )}
        {tab === 'classifica' && (
          <div data-tour="session-standings">
            <Standings ms={ms} />
          </div>
        )}
        {tab === 'giri' && (
          <div data-tour="session-laps">
            <LapTable ms={ms} combo={combo} />
          </div>
        )}
      </div>
      <p className="-mt-6 text-[12px] text-faint">
        {s.trackEvent ? `${s.trackEvent}. ` : ''}
        {ms.me.teamName ? `${ms.me.teamName}${ms.me.carNumber ? ` #${ms.me.carNumber}` : ''}. ` : ''}File {s.fileName}, versione del gioco{' '}
        {s.gameVersion}.
      </p>
    </Page>
  )
}
