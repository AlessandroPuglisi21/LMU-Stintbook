import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, FileWarning, Flag, TriangleAlert } from 'lucide-react'
import { useData } from '../store/data'
import {
  isCleanLap,
  isTimed,
  lapTimeColor,
  sectorColor,
  sectorOf,
  SECTORS,
  sessionPaceLabel,
  type ComboRecords,
  type MySession,
  type TimingColor
} from '../lib/stats'
import { fmtDateLong, fmtDelta, fmtDuration, fmtLap, fmtLength, fmtPct, fmtSpeed, SESSION_TYPE_LABEL } from '../lib/format'
import { progressPath, trackPath } from '../lib/routes'
import type { Lap, TrackLimitEvent } from '../lib/types'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { ClassChip, TypeBadge } from '../components/Badges'
import { Delta, LapTime } from '../components/Time'
import { SectorStrip } from '../components/SectorStrip'
import { EmptyState } from '../components/EmptyState'
import { LapTimesChart, type LapPoint } from '../charts/LapTimesChart'
import { SectorDeltaChart, type SectorRow } from '../charts/SectorDeltaChart'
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
  if (lap.pitIn) return 'Giro di ingresso ai box'
  if (lap.pitOut) return 'Giro di uscita dai box'
  if (!isTimed(lap)) return 'Giro senza tempo (annullato o incompleto)'
  if (lap.num === 1) return 'Primo giro'
  if (ms.bestTime !== null && lap.time > ms.bestTime * 1.07) return 'Oltre il 107% del giro migliore'
  return null
}

const TL_LABEL: Record<string, string> = {
  'Invalid Lap Cut Track': 'Giro annullato per taglio',
  'Invalid Lap Off Track': 'Giro annullato per uscita di pista',
  Warning: 'Avvertimento',
  'Drive Through Penalty': 'Penalità drive through'
}

function tlLabel(t: TrackLimitEvent): string {
  return TL_LABEL[t.resolution] ?? t.resolution
}

const FINISH_LABEL: Record<string, string> = {
  'Finished Normally': 'Arrivato',
  DNF: 'Ritirato',
  DQ: 'Squalificato',
  None: '—'
}

/* ---------- intestazione ---------- */

function InfoItem({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="label">{label}</div>
      <div className="mt-1 text-[13px] leading-5 text-fg">{children}</div>
    </div>
  )
}

function SessionInfo({ ms }: { ms: MySession }) {
  const s = ms.session
  const me = ms.me
  const conditions = [
    s.damageMult !== null ? `Danni ${s.damageMult}%` : null,
    s.fuelMult !== null ? `Carburante ×${s.fuelMult}` : null,
    s.tireMult !== null ? `Gomme ×${s.tireMult}` : null
  ].filter(Boolean)
  return (
    <section className="card grid grid-cols-[1.6fr_1fr_1fr_1.3fr_1.2fr] gap-6 px-5 py-4">
      <InfoItem label="Auto">
        <span className="flex items-center gap-2">
          <ClassChip carClass={ms.carClass} />
          <span className="truncate">{ms.car}</span>
        </span>
        <span className="mt-0.5 block truncate text-[12px] text-muted">
          {me.teamName}
          {me.carNumber ? ` #${me.carNumber}` : ''}
        </span>
      </InfoItem>
      <InfoItem label="Durata">
        {s.minutes ? `${s.minutes} min impostati` : '—'}
        <span className="mt-0.5 block text-[12px] text-muted">{fmtDuration(ms.driveSeconds)} in pista</span>
      </InfoItem>
      <InfoItem label="Percorso">
        {ms.laps.length} giri, {ms.km.toFixed(1).replace('.', ',')} km
        <span className="mt-0.5 block text-[12px] text-muted">Pista da {fmtLength(s.trackLength)}</span>
      </InfoItem>
      <InfoItem label="Condizioni">
        {conditions.join(', ') || '—'}
        <span className="mt-0.5 block truncate text-[12px] text-muted">
          {s.setting === 'Multiplayer' ? `Online${s.serverName ? `: ${s.serverName}` : ''}` : 'Offline, contro IA'}
        </span>
      </InfoItem>
      {ms.type === 'R' ? (
        <InfoItem label="Risultato">
          <span className="num text-[15px] font-medium">P{me.position ?? '—'}</span>
          {me.classPosition !== null && me.classPosition !== me.position && (
            <span className="ml-2 text-[12px] text-muted">P{me.classPosition} di classe</span>
          )}
          <span className="mt-0.5 block text-[12px] text-muted">
            {FINISH_LABEL[me.finishStatus] ?? me.finishStatus}
            {me.gridPos ? `, partito P${me.gridPos}` : ''}
            {`, ${me.pitstops} pit stop`}
          </span>
        </InfoItem>
      ) : (
        <InfoItem label="Posizione">
          <span className="num text-[15px] font-medium">P{me.position ?? '—'}</span>
          <span className="ml-2 text-[12px] text-muted">su {s.drivers.length}</span>
          <span className="mt-0.5 block text-[12px] text-muted">{me.pitstops} pit stop</span>
        </InfoItem>
      )}
    </section>
  )
}

/* ---------- card riassuntive ---------- */

function SummaryCards({ ms, combo }: { ms: MySession; combo: ComboRecords | undefined }) {
  const pb = combo?.bestLap?.time ?? null
  const isPb = combo?.bestLap?.sessionId === ms.id
  const best = ms.bestLap
  const bestSectors = best ? SECTORS.map((i) => sectorOf(best, i)) : [null, null, null]
  const bestColors: TimingColor[] = best ? SECTORS.map((i) => sectorColor(best, null, i, ms, combo)) : []
  const idealGaps = SECTORS.map((i) => {
    const b = bestSectors[i]
    const s = ms.bestSectors[i]
    return b !== null && s !== null ? b - s : null
  })
  const lostMost = idealGaps.reduce<number>((acc, g, i) => (g !== null && g > (idealGaps[acc] ?? -1) ? i : acc), 0)

  return (
    <div className="grid grid-cols-4 gap-5">
      <Card title="Giro migliore" hint={best ? `Giro ${best.num}` : 'Nessun giro valido'}>
        <div className="flex items-baseline gap-3">
          <LapTime value={ms.bestTime} color={isPb ? 'pb' : 'best'} className="text-[30px] font-medium leading-none tracking-[-0.03em]" />
          {isPb ? <span className="text-[12px] font-medium text-pb">Record personale</span> : <Delta value={ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null} className="text-[13px]" />}
        </div>
        {best && <SectorStrip className="mt-4" sectors={bestSectors} colors={bestColors} showValues />}
      </Card>

      <Card title="Giro ideale" hint="Somma dei migliori settori della sessione">
        <div className="flex items-baseline gap-3">
          <LapTime value={ms.ideal} className="text-[30px] font-medium leading-none tracking-[-0.03em]" />
          {ms.ideal !== null && ms.bestTime !== null && (
            <span className="num text-[13px] text-best">{fmtDelta(ms.ideal - ms.bestTime)}</span>
          )}
        </div>
        {ms.ideal !== null && best ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            {idealGaps.map((g, i) => (
              <div key={i} className={`rounded-md px-2 py-1.5 ${i === lostMost && g !== null && g > 0.0005 ? 'bg-slower/10 ring-1 ring-slower/30' : 'bg-ink-850'}`}>
                <div className="label">S{i + 1}</div>
                <div className={`num text-[13px] ${g !== null && g > 0.0005 ? 'text-fg' : 'text-muted'}`}>{fmtDelta(g)}</div>
              </div>
            ))}
          </div>
        ) : (
          <p className="label mt-4">Servono giri validi con tutti e tre i settori.</p>
        )}
        {ms.ideal !== null && best && idealGaps[lostMost] !== null && (idealGaps[lostMost] as number) > 0.0005 && (
          <p className="label mt-2">Nel giro migliore hai lasciato più tempo nel Settore {lostMost + 1}.</p>
        )}
      </Card>

      <Card title={sessionPaceLabel(ms.type)} hint={`${ms.cleanLaps.length} giri puliti su ${ms.laps.length}`}>
        {ms.paceMean !== null ? (
          <>
            <LapTime value={ms.paceMean} className="text-[30px] font-medium leading-none tracking-[-0.03em]" />
            <div className="mt-4 grid grid-cols-2 gap-2 text-[12px]">
              <div className="rounded-md bg-ink-850 px-2 py-1.5">
                <div className="label">Mediana</div>
                <div className="num text-[13px]">{fmtLap(ms.paceMedian)}</div>
              </div>
              <div className="rounded-md bg-ink-850 px-2 py-1.5">
                <div className="label">Dal giro migliore</div>
                <div className="num text-[13px]">{fmtDelta(ms.bestTime !== null ? ms.paceMean - ms.bestTime : null)}</div>
              </div>
            </div>
          </>
        ) : (
          <p className="mt-1 text-[13px] leading-5 text-muted">Servono almeno 3 giri puliti per calcolare il passo.</p>
        )}
      </Card>

      <Card title="Costanza" hint="Quanto sono simili tra loro i giri puliti">
        {ms.consistency !== null ? (
          <>
            <div className="flex items-baseline gap-1.5">
              <span className="num text-[30px] font-medium leading-none tracking-[-0.03em]">{ms.consistency}</span>
              <span className="text-[13px] text-muted">/100</span>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink-800">
              <div className="h-full rounded-full bg-accent" style={{ width: `${ms.consistency}%` }} />
            </div>
            <p className="label mt-2">
              Deviazione standard <span className="num text-fg/85">±{ms.stdev?.toFixed(3)}s</span>
            </p>
          </>
        ) : (
          <p className="mt-1 text-[13px] leading-5 text-muted">Servono almeno 3 giri puliti per misurare la costanza.</p>
        )}
      </Card>
    </div>
  )
}

function DisciplineCard({ ms }: { ms: MySession }) {
  const strikes = ms.trackLimitStrikes
  const hasAny = strikes.length > 0 || ms.penalties.length > 0
  return (
    <Card
      title="Limiti della pista e penalità"
      hint={`${strikes.length} segnalazioni, ${ms.penalties.length} penalità, ${ms.contacts} contatti registrati`}
    >
      {!hasAny ? (
        <p className="flex items-center gap-2 text-[13px] text-best">
          <Flag size={15} /> Sessione pulita: nessun avvertimento per i limiti della pista.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {strikes.map((t, i) => (
            <span key={i} className="inline-flex items-center gap-2 rounded-md bg-slower/10 px-2.5 py-1.5 text-[12px] ring-1 ring-slower/25">
              <TriangleAlert size={13} className="text-slower" />
              <span className="num text-fg">G{t.lap}</span>
              <span className="text-fg/80">{tlLabel(t)}</span>
            </span>
          ))}
          {ms.penalties.map((p, i) => (
            <span key={`p${i}`} className="inline-flex max-w-full items-center gap-2 rounded-md bg-danger/10 px-2.5 py-1.5 text-[12px] ring-1 ring-danger/25">
              <FileWarning size={13} className="shrink-0 text-danger" />
              <span className="truncate text-fg/85">{p.text}</span>
            </span>
          ))}
        </div>
      )}
    </Card>
  )
}

/* ---------- tabella dei giri ---------- */

function LapTable({ ms, combo }: { ms: MySession; combo: ComboRecords | undefined }) {
  const isRace = ms.type === 'R'
  const strikesByLap = new Map<number, TrackLimitEvent[]>()
  for (const t of ms.trackLimitStrikes) strikesByLap.set(t.lap, [...(strikesByLap.get(t.lap) ?? []), t])

  return (
    <Card title="Giri" hint="Viola: record personale di sempre. Verde: migliore della sessione. Giallo: più lento del giro precedente. Grigio: giro non pulito." bodyClassName="px-2 pb-2 pt-3">
      <table className="w-full text-[13px]">
        <thead className="text-[12px] text-muted">
          <tr className="border-b border-ink-700">
            <th className="px-3 py-2 text-left font-normal">Giro</th>
            <th className="px-3 py-2 text-right font-normal">Tempo</th>
            <th className="px-3 py-2 text-right font-normal">S1</th>
            <th className="px-3 py-2 text-right font-normal">S2</th>
            <th className="px-3 py-2 text-right font-normal">S3</th>
            <th className="px-3 py-2 text-right font-normal">Vel. max</th>
            <th className="px-3 py-2 text-right font-normal">Carburante</th>
            <th className="px-3 py-2 text-right font-normal">Energia</th>
            <th className="px-3 py-2 text-left font-normal">Mescola</th>
            <th className="px-3 py-2 text-right font-normal" title="Media delle quattro gomme, 0% = nuove">Usura media</th>
            {isRace && <th className="px-3 py-2 text-right font-normal">Pos.</th>}
            <th className="px-3 py-2 text-left font-normal">Note</th>
          </tr>
        </thead>
        <tbody>
          {ms.laps.map((lap, idx) => {
            const prev = idx > 0 ? ms.laps[idx - 1] : null
            const clean = isCleanLap(lap, ms.bestTime)
            const tc = lapTimeColor(lap, prev, ms, combo)
            const timeColor = !clean && tc === 'slower' ? 'none' : tc
            const strikes = strikesByLap.get(lap.num)
            const compound = lap.frontCompound === lap.rearCompound ? lap.frontCompound : `${lap.frontCompound ?? '—'} / ${lap.rearCompound ?? '—'}`
            return (
              <tr key={lap.num} className={`border-b border-ink-700/40 last:border-0 hover:bg-ink-850 ${clean ? 'text-fg' : 'text-faint'}`}>
                <td className="num px-3 py-2">{lap.num}</td>
                <td className="px-3 py-2 text-right">
                  <LapTime value={lap.time} color={timeColor} className="font-medium" />
                </td>
                {SECTORS.map((i) => {
                  const sc = sectorColor(lap, prev, i, ms, combo)
                  return (
                    <td key={i} className="px-3 py-2 text-right">
                      <LapTime value={sectorOf(lap, i)} color={!clean && sc === 'slower' ? 'none' : sc} />
                    </td>
                  )
                })}
                <td className="num px-3 py-2 text-right">{fmtSpeed(lap.topSpeed)}</td>
                <td className="num px-3 py-2 text-right" title={usedOrNull(lap.fuelUsed) === null ? 'Rifornimento durante il giro' : undefined}>
                  {fmtPct(usedOrNull(lap.fuelUsed))}
                </td>
                <td className="num px-3 py-2 text-right">{fmtPct(usedOrNull(lap.veUsed))}</td>
                <td className="px-3 py-2">{compound ?? '—'}</td>
                <td className="num px-3 py-2 text-right">{fmtPct(avgWear(lap))}</td>
                {isRace && <td className="num px-3 py-2 text-right">{lap.position ? `P${lap.position}` : '—'}</td>}
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1.5 text-[12px]">
                    {lap.pitIn && <span className="inline-flex items-center gap-1 text-muted" title="Ingresso box"><ArrowDownToLine size={13} />Box</span>}
                    {lap.pitOut && <span className="inline-flex items-center gap-1 text-muted" title="Uscita box"><ArrowUpFromLine size={13} />Uscita</span>}
                    {strikes && (
                      <span className="inline-flex items-center gap-1 text-slower" title={strikes.map(tlLabel).join(', ')}>
                        <TriangleAlert size={13} />
                        {strikes.length > 1 ? `${strikes.length} limiti` : 'Limiti'}
                      </span>
                    )}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </Card>
  )
}

/* ---------- grafici ---------- */

function SessionCharts({ ms, combo }: { ms: MySession; combo: ComboRecords | undefined }) {
  const data = useMemo(() => {
    const laps: LapPoint[] = ms.laps.map((lap, idx) => ({
      num: lap.num,
      time: lap.time,
      clean: isCleanLap(lap, ms.bestTime),
      color: lapTimeColor(lap, idx > 0 ? ms.laps[idx - 1] : null, ms, combo),
      note: lapNote(lap, ms)
    }))
    const sectors: SectorRow[] = ms.validLaps.map((lap) => {
      const t = SECTORS.map((i) => sectorOf(lap, i)) as SectorRow['t']
      return {
        x: lap.num,
        title: `Giro ${lap.num}`,
        t,
        d: SECTORS.map((i) => {
          const v = t[i]
          const b = ms.bestSectors[i]
          return v !== null && b !== null ? v - b : null
        }) as SectorRow['d']
      }
    })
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
      .map((l) => ({
        x: l.num,
        title: `Giro ${l.num}`,
        fuel: l.fuel !== null ? l.fuel * 100 : null,
        ve: l.ve !== null ? l.ve * 100 : null
      }))
    const cleanNums = new Set(ms.cleanLaps.map((l) => l.num))
    const sectorScale = sectors.filter((r) => cleanNums.has(r.x)).flatMap((r) => r.d.filter((v): v is number => v !== null))
    return { laps, sectors, sectorScale, wear, fuel, hasVe: fuel.some((r) => r.ve !== null) }
  }, [ms, combo])

  const pct = (v: number): string => `${v.toFixed(v < 10 ? 1 : 0).replace('.', ',')}%`
  const pct1 = (v: number): string => `${v.toFixed(1).replace('.', ',')}%`
  const isRace = ms.type === 'R'

  return (
    <>
      <Card title="Tempo per giro" hint="Pieno: giro pulito. Vuoto: giro non pulito. Triangolo: fuori scala (oltre il 107%).">
        {data.laps.some((l) => l.time !== null) ? (
          <LapTimesChart laps={data.laps} pb={combo?.bestLap?.time ?? null} sessionBest={ms.bestTime} />
        ) : (
          <EmptyState icon={Flag} title="Nessun giro con tempo in questa sessione" compact />
        )}
      </Card>
      <div className={isRace ? 'grid grid-cols-2 gap-5' : ''}>
        <Card title="Settori per giro" hint="Distacco di ogni settore dal migliore della sessione">
          {data.sectors.length > 0 ? (
            <SectorDeltaChart rows={data.sectors} scaleValues={data.sectorScale} refLabel="miglior settore della sessione" />
          ) : (
            <EmptyState icon={Flag} title="Nessun settore cronometrato" compact />
          )}
        </Card>
        {isRace && (
          <Card title="Posizione per giro" hint={`Su ${ms.session.drivers.length} vetture`}>
            <PositionChart rows={ms.laps.map((l) => ({ num: l.num, position: l.position }))} fieldSize={ms.session.drivers.length} />
          </Card>
        )}
      </div>
      <div className="grid grid-cols-2 gap-5">
        <Card title="Usura gomme" hint="Battistrada consumato per gomma, 0% = nuova">
          <MultiLineChart
            rows={data.wear}
            series={[
              { key: 'fl', label: 'Ant. sx', color: SERIES[0] },
              { key: 'fr', label: 'Ant. dx', color: SERIES[1] },
              { key: 'rl', label: 'Post. sx', color: SERIES[2] },
              { key: 'rr', label: 'Post. dx', color: SERIES[3] }
            ]}
            yFormatter={pct}
            valueFormatter={pct1}
            domain={[0, 'auto']}
          />
        </Card>
        <Card title={data.hasVe ? 'Carburante ed energia' : 'Carburante'} hint="Quantità rimasta a fine giro, in % del serbatoio">
          <MultiLineChart
            rows={data.fuel}
            series={[
              { key: 'fuel', label: 'Carburante', color: SERIES[0] },
              ...(data.hasVe ? [{ key: 've', label: 'Energia virtuale', color: SERIES[1] }] : [])
            ]}
            yFormatter={pct}
            valueFormatter={pct1}
            domain={[0, 100]}
          />
        </Card>
      </div>
    </>
  )
}

/* ---------- pagina ---------- */

export default function SessionDetail() {
  const { id = '' } = useParams()
  const ms = useData((s) => s.byId.get(decodeURIComponent(id)))
  const combo = useData((s) => (ms ? s.combos.get(ms.key) : undefined))

  const back = (
    <Link to="/sessioni" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-fg">
      <ChevronLeft size={15} /> Sessioni
    </Link>
  )

  if (!ms) {
    return (
      <Page title="Sessione non trovata" back={back}>
        <Card>
          <EmptyState icon={FileWarning} title="Questa sessione non è più disponibile">
            Il file potrebbe essere stato spostato o ignorato. Controlla l'elenco nelle impostazioni.
          </EmptyState>
        </Card>
      </Page>
    )
  }

  const s = ms.session
  return (
    <Page
      back={back}
      title={
        <span className="flex items-center gap-3">
          <TypeBadge type={ms.type} long />
          <Link to={trackPath(ms.track)} className="truncate hover:text-accent">{ms.track}</Link>
        </span>
      }
      subtitle={`${s.trackEvent ? `${s.trackEvent}. ` : ''}${fmtDateLong(ms.date)}`}
      actions={
        <Link to={progressPath(ms.key)} className="mb-2 text-[13px] text-accent hover:underline">
          Progressi con questa auto
        </Link>
      }
    >
      <SessionInfo ms={ms} />
      <SummaryCards ms={ms} combo={combo} />
      <DisciplineCard ms={ms} />
      <SessionCharts ms={ms} combo={combo} />
      <LapTable ms={ms} combo={combo} />
      <p className="label -mt-2">
        File: <span className="num">{s.fileName}</span>. {SESSION_TYPE_LABEL[ms.type]}, versione del gioco {s.gameVersion}.
      </p>
    </Page>
  )
}
