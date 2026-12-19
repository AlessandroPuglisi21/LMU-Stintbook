import { useMemo, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { SECTORS, sessionPaceLabel, type MySession } from '../lib/stats'
import type { FieldEntry } from '../lib/field'
import { comparableLaps, duelOf, duelRows, duelSentence, pickLap, type LapChoice } from '../lib/duel'
import { fmtDelta, fmtLap, plural } from '../lib/format'
import { SERIES } from '../charts/common'
import { MultiLineChart, type MultiRow } from '../charts/MultiLineChart'
import { Helmet } from './Helmet'
import { Select } from './Select'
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

function SectorBars({ me, them, mine, theirs }: { me: FieldEntry; them: FieldEntry; mine: LapChoice; theirs: LapChoice }) {
  const a = pickLap(me, mine)
  const b = pickLap(them, theirs)
  if (!a || !b) return <p className="text-[13px] text-muted">Per uno dei due giri mancano i tempi dei settori.</p>
  const d = duelOf(a, b)
  const max = Math.max(0.05, ...d.sectors.map((v) => Math.abs(v ?? 0)))
  const rows: Array<{ label: string; mine: number | null; theirs: number | null; delta: number | null; bar: boolean }> = [
    ...SECTORS.map((i) => ({ label: `Settore ${i + 1}`, mine: a.sectors[i], theirs: b.sectors[i], delta: d.sectors[i], bar: true })),
    { label: 'Giro', mine: a.time, theirs: b.time, delta: d.total, bar: false }
  ]
  return (
    <div>
      <p className="mb-5 max-w-[820px] text-[15px] leading-relaxed">{duelSentence(d, them.name)}</p>
      <div className="grid grid-cols-[90px_90px_minmax(0,1fr)_90px_90px] items-center gap-x-4 text-[13px]">
        <span />
        <span className="text-right text-[12px] text-faint">Tu</span>
        <div className="flex justify-between text-[12px] text-faint">
          <span>◀ guadagni</span>
          <span>perdi ▶</span>
        </div>
        <span className="text-[12px] text-faint">{firstName(them.name)}</span>
        <span className="text-right text-[12px] text-faint">Differenza</span>
        {rows.map((r) => (
          <div key={r.label} className={`contents ${r.bar ? '' : 'font-semibold'}`}>
            <span className={`py-2.5 ${r.bar ? 'text-muted' : 'border-t border-white/10 text-fg'}`}>{r.label}</span>
            <span className={`py-2.5 text-right ${r.bar ? '' : 'border-t border-white/10'}`}>
              <LapTime value={r.mine} />
            </span>
            <div className={`relative h-full py-2.5 ${r.bar ? '' : 'border-t border-white/10'}`}>
              {r.bar && (
                <>
                  <div className="absolute inset-y-1 left-1/2 w-px bg-white/15" />
                  <div className="absolute inset-y-[11px] left-0 right-0 rounded-full bg-white/[0.03]" />
                  {r.delta !== null && Math.abs(r.delta) >= 0.0005 && (
                    <motion.div
                      key={`${r.label}${r.delta}`}
                      className={`absolute inset-y-[9px] rounded-full ${r.delta < 0 ? 'bg-best' : 'bg-danger/80'}`}
                      style={r.delta < 0 ? { right: '50%', transformOrigin: 'right' } : { left: '50%', transformOrigin: 'left' }}
                      initial={{ width: 0 }}
                      animate={{ width: `${(Math.abs(r.delta) / max) * 50}%` }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    />
                  )}
                </>
              )}
            </div>
            <span className={`py-2.5 ${r.bar ? '' : 'border-t border-white/10'}`}>
              <LapTime value={r.theirs} />
            </span>
            <span className={`py-2.5 text-right ${r.bar ? '' : 'border-t border-white/10'}`}>
              <DeltaText value={r.delta} />
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/* ---------- componente ---------- */

export function LapDuel(props: Props) {
  const { ms, me, them } = props
  const isRace = ms.type === 'R'
  const [mine, setMine] = useState<LapChoice>(me.stats.bestLap ? 'best' : 'ideal')
  const [theirs, setTheirs] = useState<LapChoice>(them.stats.bestLap ? 'best' : 'ideal')
  const rows = useMemo(() => duelRows(me, them, isRace), [me, them, isRace])
  const myOpts = useMemo(() => lapOptions(me), [me])
  const theirOpts = useMemo(() => lapOptions(them), [them])

  const chart = useMemo(() => {
    const bests = [me.stats.bestTime, them.stats.bestTime].filter((v): v is number => v !== null)
    const cutoff = bests.length ? Math.min(...bests) * 1.07 : Infinity
    const keep = (t: number | null | undefined): number | null => (t != null && t <= cutoff ? t : null)
    const laps: MultiRow[] = rows.map((r) => ({ x: r.num, title: `Giro ${r.num}`, me: keep(r.mine?.time), them: keep(r.theirs?.time) }))
    const gaps: MultiRow[] = rows.filter((r) => r.gap !== null).map((r) => ({ x: r.num, title: `Fine del giro ${r.num}`, gap: r.gap }))
    return { laps, gaps, hasLaps: laps.some((r) => r.me !== null) && laps.some((r) => r.them !== null) }
  }, [rows, me, them])

  const selectedLap = (c: LapChoice): number | null => (c.startsWith('lap:') ? Number(c.slice(4)) : null)
  const myLapNum = selectedLap(mine) ?? (mine === 'best' ? (me.stats.bestLap?.num ?? null) : null)
  const theirLapNum = selectedLap(theirs) ?? (theirs === 'best' ? (them.stats.bestLap?.num ?? null) : null)
  const myComparable = new Set(comparableLaps(me).map((l) => l.num))
  const theirComparable = new Set(comparableLaps(them).map((l) => l.num))

  const pickRow = (num: number): void => {
    if (myComparable.has(num)) setMine(`lap:${num}`)
    if (theirComparable.has(num)) setTheirs(`lap:${num}`)
  }

  const name = firstName(them.name)

  return (
    <div className="flex flex-col gap-8">
      <Versus {...props} />

      <div className="surface p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h3 className="display text-[18px] font-semibold">Settore per settore</h3>
            <p className="text-[13px] text-muted">Scegli i due giri da confrontare, oppure fai clic su un giro nella tabella qui sotto.</p>
          </div>
          <div className="flex items-center gap-2">
            <Select className="w-72" label="Il tuo giro" value={mine} options={myOpts} onChange={(v) => setMine(v as LapChoice)} />
            <span className="text-[12px] text-faint">contro</span>
            <Select className="w-72" label={`Giro di ${them.name}`} value={theirs} options={theirOpts} onChange={(v) => setTheirs(v as LapChoice)} />
          </div>
        </div>
        <SectorBars me={me} them={them} mine={mine} theirs={theirs} />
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
              hint="Tempo sul giro. Esclusi i giri oltre il 107% del migliore."
              dots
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
                hint={`Distacco in pista da ${name}: sopra lo zero sei davanti`}
                dots
                height={240}
                yWidth={60}
              />
            </div>
          )}
        </div>
      )}

      <div>
        <h3 className="display mb-3 text-[18px] font-semibold">Giro per giro</h3>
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
              {rows.map((r) => {
                const selected = r.num === myLapNum || r.num === theirLapNum
                const clickable = myComparable.has(r.num) || theirComparable.has(r.num)
                const myBest = me.stats.bestLap?.num === r.num
                const theirBest = them.stats.bestLap?.num === r.num
                // Giri con box, uscita dai box o senza tempo: i distacchi non dicono molto, restano attenuati.
                const rough = !r.mine?.time || !r.theirs?.time || r.mine.pitIn || r.theirs.pitIn || r.mine.pitOut || r.theirs.pitOut
                return (
                  <tr
                    key={r.num}
                    tabIndex={clickable ? 0 : undefined}
                    className={`${clickable ? 'row-link' : ''} ${selected ? 'me-row' : rough ? 'opacity-45' : ''}`}
                    onClick={clickable ? () => pickRow(r.num) : undefined}
                    onKeyDown={clickable ? (e) => e.key === 'Enter' && pickRow(r.num) : undefined}
                    title={clickable ? 'Confronta i settori di questo giro' : undefined}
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
                    {isRace && (
                      <td className="num text-right text-muted">
                        {r.gap === null ? '—' : gapText(r.gap)}
                      </td>
                    )}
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
          Differenza e settori: il tuo tempo meno quello di {name}, in verde dove sei più veloce. In verde anche il giro migliore di ognuno. Attenuati i giri con sosta o senza tempo.
          {isRace ? ` Posizioni assolute a fine giro (tu / ${name}).` : ''} {plural(rows.length, 'giro', 'giri')} in tutto.
        </p>
      </div>
    </div>
  )
}
