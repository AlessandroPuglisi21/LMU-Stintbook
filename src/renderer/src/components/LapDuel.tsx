import { useMemo, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { SECTORS, sessionPaceLabel, type MySession } from '../lib/stats'
import type { FieldEntry } from '../lib/field'
import { comparableLaps, duelOf, duelRows, duelSentence, duelSummary, pickLap, type DuelRow, type LapChoice } from '../lib/duel'
import { fmtDelta, fmtLap, fmtSpeed } from '../lib/format'
import type { Lap } from '../lib/types'
import { SERIES } from '../charts/common'
import { MultiLineChart, type MultiRow } from '../charts/MultiLineChart'
import { Helmet } from './Helmet'
import { Select } from './Select'
import { Segmented } from './Segmented'
import { LapTime } from './Time'

const ME = SERIES[0]
const THEM = SERIES[1]

interface Props {
  ms: MySession
  me: FieldEntry
  them: FieldEntry
  myPos: number | null
  theirPos: number | null
}

const firstName = (n: string): string => n.split(' ')[0] || n

/** Distacco in pista senza segno: "1.234 s davanti" / "12.5 s dietro". */
const gapText = (v: number): string => `${fmtDelta(Math.abs(v)).slice(1)} s ${v >= 0 ? 'davanti' : 'dietro'}`

/** Differenza me − lui: verde se guadagno, rosso tenue se perdo. */
function DeltaText({ value, className = '' }: { value: number | null; className?: string }) {
  if (value === null) return <span className={`num text-faint ${className}`}>—</span>
  const tone = value < -0.0005 ? 't-best' : value > 0.0005 ? 'text-danger/85' : 'text-muted'
  return <span className={`num ${tone} ${className}`}>{fmtDelta(value)}</span>
}

const secs = (v: number): string => `${Math.abs(v).toFixed(3).replace('.', ',')} s`

/** Differenza a parole: "guadagni 0,186 s" in verde, "perdi 0,135 s" in rosso. */
function DeltaWords({ value }: { value: number | null }) {
  if (value === null) return <span className="text-faint">—</span>
  if (Math.abs(value) < 0.0005) return <span className="text-muted">pari</span>
  return value < 0 ? <span className="t-best">guadagni {secs(value)}</span> : <span className="text-danger/85">perdi {secs(value)}</span>
}

/* ---------- testa a testa ---------- */

function VersusRow({ label, mine, theirs, better }: { label: string; mine: ReactNode; theirs: ReactNode; better: 'me' | 'them' | null }) {
  return (
    <div className="grid grid-cols-[1fr_150px_1fr] items-center py-2 text-[15px]">
      <div className={`num text-right ${better === 'me' ? 'font-semibold text-fg' : 'text-muted'}`}>{mine}</div>
      <div className="text-center text-[12px] text-faint">{label}</div>
      <div className={`num ${better === 'them' ? 'font-semibold text-fg' : 'text-muted'}`}>{theirs}</div>
    </div>
  )
}

const lower = (a: number | null, b: number | null): 'me' | 'them' | null =>
  a === null || b === null || Math.abs(a - b) < 0.0005 ? null : a < b ? 'me' : 'them'

function Versus({ ms, me, them, myPos, theirPos }: Props) {
  const isRace = ms.type === 'R'
  const status = (e: FieldEntry): string | null => (e.driver.finishStatus === 'DNF' ? 'Ritiro' : e.driver.finishStatus === 'DQ' ? 'Squalifica' : null)
  const side = (e: FieldEntry, align: 'left' | 'right', color: string) => (
    <div className={`flex min-w-0 items-center gap-3 ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}>
      <Helmet name={e.name} size={44} />
      <div className="min-w-0">
        <div className="display flex items-center gap-2 truncate text-[19px] font-semibold leading-tight" style={{ justifyContent: align === 'right' ? 'flex-end' : undefined }}>
          {align === 'left' && <span className="h-[3px] w-3 rounded-full" style={{ background: color }} />}
          {e.isMe ? 'Tu' : e.name}
          {align === 'right' && <span className="h-[3px] w-3 rounded-full" style={{ background: color }} />}
        </div>
        <div className="truncate text-[12px] text-faint">{e.driver.carType}</div>
      </div>
    </div>
  )
  return (
    <div className="surface px-6 py-5">
      <div className="mb-3 grid grid-cols-[1fr_150px_1fr] items-center">
        <div className="flex justify-end">{side(me, 'right', ME)}</div>
        <div className="display text-center text-[13px] font-semibold tracking-[0.2em] text-faint">VS</div>
        <div>{side(them, 'left', THEM)}</div>
      </div>
      <VersusRow
        label={isRace ? 'Al traguardo' : 'Posizione'}
        mine={status(me) ?? (myPos ? `P${myPos}` : '—')}
        theirs={status(them) ?? (theirPos ? `P${theirPos}` : '—')}
        better={lower(status(me) ? null : myPos, status(them) ? null : theirPos)}
      />
      <VersusRow label="Giro migliore" mine={fmtLap(me.stats.bestTime)} theirs={fmtLap(them.stats.bestTime)} better={lower(me.stats.bestTime, them.stats.bestTime)} />
      <VersusRow label="Giro ideale" mine={fmtLap(me.stats.ideal)} theirs={fmtLap(them.stats.ideal)} better={lower(me.stats.ideal, them.stats.ideal)} />
      <VersusRow label={sessionPaceLabel(ms.type)} mine={fmtLap(me.stats.paceMean)} theirs={fmtLap(them.stats.paceMean)} better={lower(me.stats.paceMean, them.stats.paceMean)} />
      <VersusRow
        label="Costanza"
        mine={me.stats.consistency ?? '—'}
        theirs={them.stats.consistency ?? '—'}
        better={lower(them.stats.consistency, me.stats.consistency)}
      />
      <VersusRow label="Giri" mine={me.driver.laps.length} theirs={them.driver.laps.length} better={null} />
    </div>
  )
}

/* ---------- confronto dei settori ---------- */

function lapOptions(e: FieldEntry): Array<{ value: string; label: string }> {
  const opts: Array<{ value: string; label: string }> = []
  if (e.stats.bestLap) opts.push({ value: 'best', label: `Giro migliore (${e.stats.bestLap.num}°), ${fmtLap(e.stats.bestTime)}` })
  if (e.stats.ideal !== null) opts.push({ value: 'ideal', label: `Giro ideale (migliori settori), ${fmtLap(e.stats.ideal)}` })
  for (const l of comparableLaps(e)) {
    const t = l.time ?? (l.s1 as number) + (l.s2 as number) + (l.s3 as number)
    opts.push({ value: `lap:${l.num}`, label: `Giro ${l.num}, ${fmtLap(t)}${l.time === null ? ' (annullato)' : ''}${l.pitIn ? ' (box)' : ''}` })
  }
  return opts
}

/* ---------- barre dei distacchi ---------- */

interface BarRow {
  label: string
  mine?: number | null
  theirs?: number | null
  delta: number | null
  bar: boolean
}

/** Righe con barra divergente: verso sinistra (verde) dove guadagni, verso destra (rosso) dove perdi. */
function DeltaBars({ rows, name, values = true }: { rows: BarRow[]; name: string; values?: boolean }) {
  const max = Math.max(0.05, ...rows.filter((r) => r.bar).map((r) => Math.abs(r.delta ?? 0)))
  const cols = values ? 'grid-cols-[90px_90px_minmax(0,1fr)_90px_130px]' : 'grid-cols-[90px_minmax(0,1fr)_130px]'
  const line = (r: BarRow): string => (r.bar ? '' : 'border-t border-white/10')
  return (
    <div className={`grid ${cols} items-center gap-x-4 text-[13px]`}>
      <span />
      {values && <span className="text-right text-[12px] text-faint">Tu</span>}
      <div className="flex justify-between text-[12px] text-faint">
        <span>◀ più veloce tu</span>
        <span>più veloce {name} ▶</span>
      </div>
      {values && <span className="text-[12px] text-faint">{name}</span>}
      <span className="text-right text-[12px] text-faint">Per te</span>
      {rows.map((r) => (
        <div key={r.label} className={`contents ${r.bar ? '' : 'font-semibold'}`}>
          <span className={`py-2.5 ${r.bar ? 'text-muted' : `${line(r)} text-fg`}`}>{r.label}</span>
          {values && (
            <span className={`py-2.5 text-right ${line(r)}`}>
              <LapTime value={r.mine} />
            </span>
          )}
          <div className={`relative h-full py-2.5 ${line(r)}`}>
            {r.bar && (
              <>
                <div className="absolute inset-y-1 left-1/2 w-px bg-white/15" />
                <div className="absolute inset-y-[11px] left-0 right-0 rounded-full bg-white/[0.03]" />
                {r.delta !== null && Math.abs(r.delta) >= 0.0005 && (
                  <motion.div
                    key={`${r.label}${r.delta}`}
                    className={`absolute inset-y-[9px] rounded-full ${r.delta < 0 ? 'bg-best' : 'bg-danger/80'}`}
                    style={r.delta < 0 ? { right: '50%' } : { left: '50%' }}
                    initial={{ width: 0 }}
                    animate={{ width: `${(Math.abs(r.delta) / max) * 50}%` }}
                    transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
              </>
            )}
          </div>
          {values && (
            <span className={`py-2.5 ${line(r)}`}>
              <LapTime value={r.theirs} />
            </span>
          )}
          <span className={`num py-2.5 text-right ${line(r)}`}>
            <DeltaWords value={r.delta} />
          </span>
        </div>
      ))}
    </div>
  )
}

/* ---------- tutti i giri ---------- */

/** La frase principale del confronto medio, in parole semplici. */
function AverageVerdict({ total, name, common, meFaster, themFaster }: { total: number | null; name: string; common: number; meFaster: number; themFaster: number }) {
  const head =
    total === null ? (
      <>Non ci sono abbastanza settori per una media</>
    ) : Math.abs(total) < 0.0005 ? (
      <>In media avete lo stesso passo</>
    ) : total > 0 ? (
      <>
        In media perdi <span className="text-danger/90">{secs(total)}</span> al giro rispetto a {name}
      </>
    ) : (
      <>
        In media guadagni <span className="t-best">{secs(total)}</span> al giro rispetto a {name}
      </>
    )
  const all = common === 2 ? 'tutti e due' : `tutti e ${common}`
  const perLap =
    common < 2
      ? ''
      : meFaster === 0 && themFaster > 0
        ? `Giro per giro ${name} è più veloce in ${themFaster === common ? all : themFaster}.`
        : themFaster === 0 && meFaster > 0
          ? `Giro per giro sei più veloce tu in ${meFaster === common ? all : meFaster}.`
          : `Giro per giro sei più veloce tu in ${meFaster}, ${name} in ${themFaster}.`
  return (
    <div>
      <p className="display text-[24px] font-semibold leading-tight">{head}</p>
      <p className="mt-2 max-w-[820px] text-[14px] leading-relaxed text-muted">
        Il confronto usa {common === 1 ? "l'unico giro" : `i ${common} giri`} in cui entrambi avete girato puliti: niente primo giro, niente soste ai box,
        niente giri molto lenti. {perLap}
      </p>
    </div>
  )
}

/** Consiglio finale: dove perdi di più e dove vai meglio. */
function Takeaway({ sectors }: { sectors: (number | null)[] }) {
  const known = SECTORS.filter((i) => sectors[i] !== null && Math.abs(sectors[i] as number) >= 0.0005)
  if (!known.length) return null
  const worst = known.reduce((a, i) => ((sectors[i] as number) > (sectors[a] as number) ? i : a))
  const best = known.reduce((a, i) => ((sectors[i] as number) < (sectors[a] as number) ? i : a))
  const w = sectors[worst] as number
  const b = sectors[best] as number
  const parts: string[] = []
  if (w > 0) parts.push(`Perdi di più nel Settore ${worst + 1} (${secs(w)} al giro): è lì che c'è più margine.`)
  else parts.push('Vai più forte in tutti i settori.')
  if (b < 0 && w > 0) parts.push(`Il tuo punto forte è il Settore ${best + 1}.`)
  return <p className="mt-4 rounded-lg bg-white/[0.03] px-4 py-3 text-[13px] text-fg">{parts.join(' ')}</p>
}

function AllLaps({ ms, me, them, rows, onPickLap }: Props & { rows: DuelRow[]; onPickLap: (num: number) => void }) {
  const isRace = ms.type === 'R'
  const name = firstName(them.name)
  const [filter, setFilter] = useState<'all' | 'clean'>('all')
  const summary = useMemo(() => duelSummary(rows, me, them), [rows, me, them])
  const myClean = useMemo(() => new Set(me.stats.cleanLaps.map((l) => l.num)), [me])
  const theirClean = useMemo(() => new Set(them.stats.cleanLaps.map((l) => l.num)), [them])
  const shown = filter === 'clean' ? rows.filter((r) => myClean.has(r.num) && theirClean.has(r.num)) : rows
  const myComparable = new Set(comparableLaps(me).map((l) => l.num))
  const theirComparable = new Set(comparableLaps(them).map((l) => l.num))

  const chart = useMemo(() => {
    const bests = [me.stats.bestTime, them.stats.bestTime].filter((v): v is number => v !== null)
    const cutoff = bests.length ? Math.min(...bests) * 1.07 : Infinity
    const keep = (t: number | null | undefined): number | null => (t != null && t <= cutoff ? t : null)
    const laps: MultiRow[] = rows.map((r) => ({ x: r.num, title: `Giro ${r.num}`, me: keep(r.mine?.time), them: keep(r.theirs?.time) }))
    const gaps: MultiRow[] = rows.filter((r) => r.gap !== null).map((r) => ({ x: r.num, title: `Fine del giro ${r.num}`, gap: r.gap }))
    return { laps, gaps, hasLaps: laps.some((r) => r.me !== null) && laps.some((r) => r.them !== null) }
  }, [rows, me, them])

  const m = summary.mean
  return (
    <div className="flex flex-col gap-6">
      <div className="surface p-6">
        {summary.common === 0 ? (
          <p className="text-[15px] text-muted">Nessun giro pulito in comune da confrontare: guarda la tabella qui sotto o confronta un giro alla volta.</p>
        ) : (
          <>
            <AverageVerdict total={m.total} name={name} common={summary.common} meFaster={summary.meFaster} themFaster={summary.themFaster} />
            <div className="mt-6 text-[13px] font-medium text-muted">Settore per settore, in media su ogni giro</div>
            <div className="mt-2">
              <DeltaBars
                name={name}
                values={false}
                rows={[
                  ...SECTORS.map((i) => ({ label: `Settore ${i + 1}`, delta: m.sectors[i], bar: true })),
                  { label: 'Giro', delta: m.total, bar: false }
                ]}
              />
            </div>
            <Takeaway sectors={m.sectors} />
          </>
        )}
      </div>

      {chart.hasLaps && (
        <div className={`grid gap-6 ${isRace && chart.gaps.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          <div className="surface p-5">
            <MultiLineChart
              rows={chart.laps}
              series={[
                { key: 'me', label: 'Tu', color: ME },
                { key: 'them', label: them.name, color: THEM }
              ]}
              yFormatter={fmtLap}
              hint="Tempi sul giro: più in basso è meglio"
              dots={chart.laps.length <= 60}
              height={240}
              yWidth={60}
            />
          </div>
          {isRace && chart.gaps.length > 1 && (
            <div className="surface p-5">
              <MultiLineChart
                rows={chart.gaps}
                series={[{ key: 'gap', label: 'Vantaggio', color: SERIES[2] }]}
                yFormatter={(v) => fmtDelta(v, 1)}
                valueFormatter={gapText}
                hint={`Distacco in pista da ${name} a fine giro: sopra lo zero sei davanti, sotto sei dietro`}
                dots={chart.gaps.length <= 60}
                height={240}
                yWidth={60}
              />
            </div>
          )}
        </div>
      )}

      <div>
        <div className="mb-3 flex items-end justify-between gap-4">
          <h3 className="display text-[18px] font-semibold">Giro per giro</h3>
          <Segmented
            label="Giri da mostrare"
            value={filter}
            options={[
              { value: 'all', label: 'Tutti' },
              { value: 'clean', label: 'Solo puliti per entrambi' }
            ]}
            onChange={setFilter}
          />
        </div>
        <div className="-mx-3 max-h-[560px] overflow-y-auto">
          <table className="sheet">
            <thead className="sticky top-0 z-10 bg-ink-950">
              <tr>
                <th className="w-14 text-left">Giro</th>
                <th className="text-right">Tu</th>
                <th className="text-right">{name}</th>
                <th className="text-right">Differenza</th>
                <th className="text-right">S1</th>
                <th className="text-right">S2</th>
                <th className="text-right">S3</th>
                {isRace && <th className="text-right">Distacco</th>}
                {isRace && <th className="text-right">Posizioni</th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const clickable = myComparable.has(r.num) || theirComparable.has(r.num)
                const myBest = me.stats.bestLap?.num === r.num
                const theirBest = them.stats.bestLap?.num === r.num
                const rough = !myClean.has(r.num) || !theirClean.has(r.num)
                return (
                  <tr
                    key={r.num}
                    tabIndex={clickable ? 0 : undefined}
                    className={`${clickable ? 'row-link' : ''} ${rough ? 'opacity-45' : ''}`}
                    onClick={clickable ? () => onPickLap(r.num) : undefined}
                    onKeyDown={clickable ? (e) => e.key === 'Enter' && onPickLap(r.num) : undefined}
                    title={clickable ? 'Confronta questo giro settore per settore' : undefined}
                  >
                    <td className="num text-muted">
                      {r.num}
                      {(r.mine?.pitIn || r.theirs?.pitIn) && <span className="ml-1.5 text-[11px] text-faint">box</span>}
                    </td>
                    <td className="text-right">
                      <LapTime value={r.mine?.time} color={myBest ? 'best' : 'none'} />
                    </td>
                    <td className="text-right">
                      <LapTime value={r.theirs?.time} color={theirBest ? 'best' : 'none'} className={theirBest ? '' : 'text-muted'} />
                    </td>
                    <td className="text-right">
                      <DeltaText value={r.lapDelta} className="font-semibold" />
                    </td>
                    {SECTORS.map((i) => (
                      <td key={i} className="text-right">
                        <DeltaText value={r.sectorDeltas[i]} />
                      </td>
                    ))}
                    {isRace && <td className="num text-right text-muted">{r.gap === null ? '—' : gapText(r.gap)}</td>}
                    {isRace && (
                      <td className="num text-right text-muted">
                        {r.mine?.position ? `P${r.mine.position}` : '—'}
                        <span className="text-faint"> / {r.theirs?.position ? `P${r.theirs.position}` : '—'}</span>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] text-faint">
          Il tuo tempo meno quello di {name}: in verde dove sei più veloce. Attenuati i giri non puliti per uno dei due. Clic su un giro per confrontarlo settore per
          settore.{isRace ? ` Posizioni assolute a fine giro (tu / ${name}).` : ''}
        </p>
      </div>
    </div>
  )
}

/* ---------- un giro ---------- */

function lapOf(e: FieldEntry, num: number | null): Lap | null {
  return num === null ? null : (e.driver.laps.find((l) => l.num === num) ?? null)
}

function OneLap({ me, them, mine, theirs, setMine, setTheirs }: Props & { mine: LapChoice; theirs: LapChoice; setMine: (c: LapChoice) => void; setTheirs: (c: LapChoice) => void }) {
  const myOpts = useMemo(() => lapOptions(me), [me])
  const theirOpts = useMemo(() => lapOptions(them), [them])
  const name = firstName(them.name)
  const a = pickLap(me, mine)
  const b = pickLap(them, theirs)
  const d = a && b ? duelOf(a, b) : null
  const la = lapOf(me, a?.lapNum ?? null)
  const lb = lapOf(them, b?.lapNum ?? null)
  const common = comparableLaps(me)
    .map((l) => l.num)
    .filter((n) => comparableLaps(them).some((l) => l.num === n))

  const preset = (x: LapChoice, y: LapChoice): void => {
    setMine(x)
    setTheirs(y)
  }
  const chip = 'h-7 rounded-md px-2.5 text-[12px] text-muted transition-colors hover:bg-ink-800 hover:text-fg'

  const facts: Array<{ label: string; mine: string; theirs: string }> = []
  if (la || lb) {
    facts.push({ label: 'Velocità massima', mine: fmtSpeed(la?.topSpeed), theirs: fmtSpeed(lb?.topSpeed) })
    if (la?.position || lb?.position) facts.push({ label: 'Posizione a fine giro', mine: la?.position ? `P${la.position}` : '—', theirs: lb?.position ? `P${lb.position}` : '—' })
    const tyre = (l: Lap | null): string => (l?.frontCompound ? l.frontCompound.split(',').pop() ?? '—' : '—')
    if (la?.frontCompound || lb?.frontCompound) facts.push({ label: 'Gomme', mine: tyre(la), theirs: tyre(lb) })
    const state = (l: Lap | null): string =>
      !l ? '—' : l.pitIn ? 'ingresso box' : l.pitOut ? 'uscita box' : l.time === null ? 'annullato' : l.num === 1 ? 'primo giro' : 'regolare'
    facts.push({ label: 'Giro', mine: state(la), theirs: state(lb) })
  }

  return (
    <div className="surface p-6">
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Select className="w-72" label="Il tuo giro" value={mine} options={myOpts} onChange={(v) => setMine(v as LapChoice)} />
        <span className="text-[12px] text-faint">contro</span>
        <Select className="w-72" label={`Giro di ${them.name}`} value={theirs} options={theirOpts} onChange={(v) => setTheirs(v as LapChoice)} />
        <div className="ml-auto flex items-center gap-1">
          <button type="button" className={chip} onClick={() => preset('best', 'best')}>
            Migliore contro migliore
          </button>
          <button type="button" className={chip} onClick={() => preset('ideal', 'ideal')}>
            Ideale contro ideale
          </button>
          {common.length > 0 && (
            <Select
              className="w-40"
              label="Stesso giro per entrambi"
              value=""
              allLabel="Stesso giro…"
              options={common.map((n) => ({ value: String(n), label: `Giro ${n}` }))}
              onChange={(v) => v && preset(`lap:${Number(v)}`, `lap:${Number(v)}`)}
            />
          )}
        </div>
      </div>
      {!a || !b || !d ? (
        <p className="text-[13px] text-muted">Per uno dei due giri mancano i tempi dei settori.</p>
      ) : (
        <>
          <p className="mb-5 max-w-[860px] text-[15px] leading-relaxed">{duelSentence(d, them.name)}</p>
          <DeltaBars
            name={name}
            rows={[
              ...SECTORS.map((i) => ({ label: `Settore ${i + 1}`, mine: a.sectors[i], theirs: b.sectors[i], delta: d.sectors[i], bar: true })),
              { label: 'Giro', mine: a.time, theirs: b.time, delta: d.total, bar: false }
            ]}
          />
          {facts.length > 0 && (
            <div className="mt-6 grid grid-cols-[1fr_150px_1fr] border-t border-white/10 pt-3">
              {facts.map((f) => (
                <div key={f.label} className="contents text-[13px]">
                  <span className="num py-1.5 text-right text-muted">{f.mine}</span>
                  <span className="py-1.5 text-center text-[12px] text-faint">{f.label}</span>
                  <span className="num py-1.5 text-muted">{f.theirs}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

/* ---------- sezione ---------- */

export function LapDuel(props: Props) {
  const { ms, me, them } = props
  const isRace = ms.type === 'R'
  const [mode, setMode] = useState<'all' | 'one'>('all')
  const [mine, setMine] = useState<LapChoice>(me.stats.bestLap ? 'best' : 'ideal')
  const [theirs, setTheirs] = useState<LapChoice>(them.stats.bestLap ? 'best' : 'ideal')
  const rows = useMemo(() => duelRows(me, them, isRace), [me, them, isRace])
  const topRef = useRef<HTMLDivElement>(null)

  const pickLapNum = (num: number): void => {
    if (comparableLaps(me).some((l) => l.num === num)) setMine(`lap:${num}`)
    if (comparableLaps(them).some((l) => l.num === num)) setTheirs(`lap:${num}`)
    setMode('one')
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="flex flex-col gap-6">
      <Versus {...props} />
      <div ref={topRef} className="flex scroll-mt-4 items-center justify-between gap-4">
        <Segmented
          label="Cosa confrontare"
          value={mode}
          options={[
            { value: 'all', label: 'Tutti i giri' },
            { value: 'one', label: 'Un giro' }
          ]}
          onChange={setMode}
        />
        <span className="text-[13px] text-muted">
          {mode === 'all' ? 'Media, grafici e tabella di tutta la sessione' : 'Scegli due giri qualsiasi e confrontali settore per settore'}
        </span>
      </div>
      {mode === 'all' ? (
        <AllLaps {...props} rows={rows} onPickLap={pickLapNum} />
      ) : (
        <OneLap {...props} mine={mine} theirs={theirs} setMine={setMine} setTheirs={setTheirs} />
      )}
    </div>
  )
}
