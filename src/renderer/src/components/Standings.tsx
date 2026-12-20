import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { useData } from '../store/data'
import { fieldClasses, raceGap, sessionField, standings, type FieldEntry, type RaceGap } from '../lib/field'
import { SECTORS, sessionPaceLabel, sessionTitle, type MySession } from '../lib/stats'
import { classInfo } from '../lib/classes'
import { fmtDelta, fmtLap, plural, SESSION_TYPE_LABEL } from '../lib/format'
import { driverPath, fromHere } from '../lib/routes'
import { Section } from './Section'
import { Segmented } from './Segmented'
import { ClassBadge } from './Badges'
import { LapTime } from './Time'
import { Helmet } from './Helmet'
import { ArrowDown, ArrowUp, ImageDown, Minus } from 'lucide-react'
import { Button } from './Button'
import { ShareImageDialog } from './ShareImageDialog'
import { renderStandingsImage, type ShareRow, type ShareStandings } from './standingsImage'
import { trackMap } from '../lib/trackmaps'
import { mapOf } from '../lib/catalog'

function GapCell({ gap }: { gap: RaceGap }) {
  switch (gap.kind) {
    case 'leader':
      return null
    case 'time':
      return <span className="num text-muted">{fmtDelta(gap.seconds)}</span>
    case 'laps':
      return <span className="text-muted">+{plural(gap.laps, 'giro', 'giri')}</span>
    case 'status':
      // Ritiro e squalifica si leggono nella colonna Arrivo.
      return <span className="text-faint">—</span>
    case 'unknown':
      return <span className="text-faint">—</span>
  }
}

function DriverCell({ e }: { e: FieldEntry }) {
  return (
    <div className="flex min-w-0 max-w-[290px] items-center gap-2.5">
      <Helmet name={e.name} size={24} />
      <div className="min-w-0">
        <div className="truncate">
          {e.name}
          {e.isMe && <span className="ml-2 text-[11px] text-muted">tu</span>}
          {!e.isHuman && <span className="ml-2 text-[11px] text-faint">IA</span>}
        </div>
        <div className="truncate text-[12px] text-faint">{e.driver.carType}</div>
      </div>
    </div>
  )
}

const ordinal = (n: number): string => `${n}°`

/** Classifica della sessione con tutti i piloti: la mia riga evidenziata. */
export function Standings({ ms }: { ms: MySession }) {
  const playerName = useData((s) => s.playerName) ?? ''
  const navigate = useNavigate()
  const field = useMemo(() => sessionField(ms.session, playerName), [ms, playerName])
  const multiClass = fieldClasses(field).length > 1
  const [scope, setScope] = useState<'class' | 'all'>('class')
  const [sharing, setSharing] = useState(false)
  const cls = multiClass && scope === 'all' ? null : ms.carClass
  const list = useMemo(() => standings(field, ms.type, cls), [field, ms.type, cls])

  if (field.length < 2) return null

  const isRace = ms.type === 'R'
  const leader = list[0]
  const timed = list.filter((e) => e.stats.bestTime !== null)
  const fastest = timed.reduce<FieldEntry | null>((a, e) => (!a || (e.stats.bestTime as number) < (a.stats.bestTime as number) ? e : a), null)
  const bestSectors = SECTORS.map((i) => {
    const v = list.map((e) => e.stats.bestSectors[i]).filter((x): x is number => x !== null)
    return v.length ? Math.min(...v) : null
  })
  const paced = list.filter((e) => e.stats.paceMean !== null).sort((a, b) => (a.stats.paceMean as number) - (b.stats.paceMean as number))

  const me = list.find((e) => e.isMe)
  const myPos = me ? list.indexOf(me) + 1 : null
  const where = cls && multiClass ? ` in ${classInfo(cls).label}` : ''

  const sentences: string[] = []
  if (me && myPos) {
    if (isRace) {
      const grid = cls ? me.driver.classGridPos : me.driver.gridPos
      const status = me.driver.finishStatus
      sentences.push(
        status === 'DNF'
          ? `Ritiro dopo ${plural(me.driver.lapsCompleted, 'giro', 'giri')}: ${ordinal(myPos)} su ${list.length}${where} in classifica.`
          : `Al traguardo ${ordinal(myPos)} su ${list.length}${where}${grid ? `, partenza dalla ${grid}ª posizione` : ''}.`
      )
    } else if (me.stats.bestTime === null) {
      sentences.push(`Nessun tempo valido: ${list.length} piloti${where}.`)
    } else if (myPos === 1) {
      sentences.push(`Primo tempo su ${list.length}${where}.`)
    } else if (leader.stats.bestTime !== null) {
      sentences.push(`${ordinal(myPos)} tempo su ${list.length}${where}, a ${fmtDelta(me.stats.bestTime - leader.stats.bestTime)} dal primo (${leader.name}).`)
    }
    const paceIdx = paced.indexOf(me)
    if (paceIdx >= 0 && paced.length > 1) sentences.push(`${sessionPaceLabel(ms.type)} ${ordinal(paceIdx + 1)} su ${paced.length}.`)
    const mySectors = SECTORS.filter((i) => me.stats.bestSectors[i] !== null && me.stats.bestSectors[i] === bestSectors[i]).map((i) => `S${i + 1}`)
    if (mySectors.length) sentences.push(`Miglior ${mySectors.join(' e ')} della sessione.`)
    if (isRace && fastest) {
      sentences.push(fastest.isMe ? 'Hai fatto il giro più veloce.' : `Giro più veloce: ${fastest.name}, ${fmtLap(fastest.stats.bestTime)}.`)
    }
  }

  const showClass = multiClass && cls === null

  const shareData = (): ShareStandings => {
    const rows: ShareRow[] = list.map((e, idx) => {
      const pos = idx + 1
      const grid = cls ? e.driver.classGridPos : e.driver.gridPos
      const status = e.driver.finishStatus
      let gap = ''
      if (isRace) {
        const g = raceGap(e, leader)
        gap = g.kind === 'time' ? fmtDelta(g.seconds) : g.kind === 'laps' ? `+${plural(g.laps, 'giro', 'giri')}` : ''
      } else if (idx > 0 && e.stats.bestTime !== null && leader.stats.bestTime !== null) {
        gap = fmtDelta(e.stats.bestTime - leader.stats.bestTime)
      }
      return {
        pos,
        name: e.name,
        car: e.driver.carType,
        isMe: e.isMe,
        isAi: !e.isHuman,
        laps: isRace ? e.driver.lapsCompleted : e.stats.laps.length,
        gap,
        best: fmtLap(e.stats.bestTime),
        bestIsFastest: fastest === e,
        moved: !isRace ? null : status === 'DNF' ? 'RIT' : status === 'DQ' ? 'SQ' : grid !== null ? grid - pos : null
      }
    })
    const online = ms.session.setting === 'Multiplayer'
    const m = mapOf(ms)
    const map = trackMap(m.venue, m.course, m.length)
    return {
      typeLabel: SESSION_TYPE_LABEL[ms.type],
      title: ms.title ?? ms.track,
      date: new Date(ms.date).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }),
      subtitle: `${cls ? classInfo(cls).label : 'Tutte le classi'}, ${list.length} piloti, ${online ? 'online' : "contro l'IA"}${ms.title ? `. ${ms.track}` : ''}`,
      classColor: classInfo(cls ?? ms.carClass).color,
      isRace,
      rows,
      map: map ? { d: map.d, viewBox: map.viewBox } : null,
      fastest: fastest ? `${fastest.name}, ${fmtLap(fastest.stats.bestTime)}` : null
    }
  }
  const shareName = `Classifica ${SESSION_TYPE_LABEL[ms.type]} ${ms.track} ${new Date(ms.date).toISOString().slice(0, 10)}`

  return (
    <Section
      aside={
        <div className="flex items-center gap-3">
          {multiClass && (
            <Segmented
              label="Classifica"
              value={scope}
              options={[
                { value: 'class', label: `Solo ${classInfo(ms.carClass).label}` },
                { value: 'all', label: 'Tutte le classi' }
              ]}
              onChange={setScope}
            />
          )}
          <Button icon={ImageDown} onClick={() => setSharing(true)} title="Crea un'immagine della classifica da condividere">
            Immagine
          </Button>
        </div>
      }
    >
      <ShareImageDialog open={sharing} onClose={() => setSharing(false)} render={() => renderStandingsImage(shareData())} fileName={shareName} />
      {sentences.length > 0 && <p className="mb-4 max-w-[760px] text-[15px] leading-relaxed">{sentences.join(' ')}</p>}
      <div className="-mx-3">
        <table className="sheet">
          <thead>
            <tr>
              <th className="w-12 text-left">Pos.</th>
              <th className="text-left">Pilota</th>
              {showClass && <th className="text-left">Classe</th>}
              {isRace ? (
                <>
                  <th className="text-right">Distacco</th>
                  <th className="text-right">Giri</th>
                  <th className="text-right">Giro migliore</th>
                  <th className="text-right">Passo</th>
                  <th className="text-right">Soste</th>
                  <th className="text-right">Partenza</th>
                  <th className="text-right">Arrivo</th>
                </>
              ) : (
                <>
                  <th className="text-right">Giro migliore</th>
                  <th className="text-right">Distacco</th>
                  <th className="text-right">S1</th>
                  <th className="text-right">S2</th>
                  <th className="text-right">S3</th>
                  <th className="text-right">Passo</th>
                  <th className="text-right">Giri</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {list.map((e, idx) => {
              const pos = idx + 1
              const best = e.stats.bestTime
              const isFastest = fastest === e
              const grid = cls ? e.driver.classGridPos : e.driver.gridPos
              const moved = grid !== null && e.driver.finishStatus !== 'DNF' && e.driver.finishStatus !== 'DQ' ? grid - pos : null
              return (
                <tr
                  key={e.name}
                  className={e.isMe ? 'me-row' : 'row-link'}
                  tabIndex={e.isMe ? undefined : 0}
                  onClick={e.isMe ? undefined : () => navigate(driverPath(e.name, ms.id), fromHere(sessionTitle(ms)))}
                  onKeyDown={e.isMe ? undefined : (ev) => ev.key === 'Enter' && navigate(driverPath(e.name, ms.id), fromHere(sessionTitle(ms)))}
                  title={e.isMe ? undefined : `Confronta i tuoi giri con quelli di ${e.name}`}
                >
                  <td className="num text-muted">{pos}</td>
                  <td>
                    <DriverCell e={e} />
                  </td>
                  {showClass && (
                    <td className="text-muted">
                      <ClassBadge carClass={e.driver.carClass} />
                    </td>
                  )}
                  {isRace ? (
                    <>
                      <td className="text-right">
                        <GapCell gap={raceGap(e, leader)} />
                      </td>
                      <td className="num text-right text-muted">{e.driver.lapsCompleted}</td>
                      <td className="text-right">
                        <LapTime value={best} color={isFastest ? 'best' : 'none'} />
                      </td>
                      <td className="text-right">
                        <LapTime value={e.stats.paceMean} className="text-muted" />
                      </td>
                      <td className="num text-right text-muted">{e.driver.pitstops}</td>
                      <td className="num text-right text-muted">{grid ? `P${grid}` : '—'}</td>
                      <td className="num text-right">
                        <FinishCell pos={pos} status={e.driver.finishStatus} moved={moved} />
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="text-right">
                        <LapTime value={best} color={isFastest ? 'best' : 'none'} className="font-semibold" />
                      </td>
                      <td className="num text-right text-muted">
                        {idx === 0 || best === null || leader.stats.bestTime === null ? '' : fmtDelta(best - leader.stats.bestTime)}
                      </td>
                      {SECTORS.map((i) => {
                        const v = e.stats.bestSectors[i]
                        const top = v !== null && v === bestSectors[i]
                        return (
                          <td key={i} className="text-right">
                            <LapTime value={v} color={top ? 'best' : 'none'} className={top ? '' : 'text-muted'} />
                          </td>
                        )
                      })}
                      <td className="text-right">
                        <LapTime value={e.stats.paceMean} className="text-muted" />
                      </td>
                      <td className="num text-right text-muted">{e.stats.laps.length}</td>
                    </>
                  )}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[12px] text-faint">
        Clic su un pilota per confrontare i giri e i settori con i tuoi. In verde il giro e i settori più veloci della classifica. Settori: il migliore di ogni pilota, anche da giri diversi. Passo: media dei giri puliti, almeno 3.{isRace && ' Arrivo: posizioni guadagnate dalla partenza (freccia verde), perse (freccia rossa) o uguali (lineetta grigia); RIT = ritiro, SQ = squalifica.'}
      </p>
    </Section>
  )
}

/** Arrivo in gara: posizione con le posizioni guadagnate o perse, oppure RIT (giallo) o SQ (rosso). */
function FinishCell({ pos, status, moved }: { pos: number; status: string; moved: number | null }) {
  if (status === 'DNF') return <span className="font-semibold tracking-wide t-slower" title="Ritiro">RIT</span>
  if (status === 'DQ') return <span className="font-semibold tracking-wide" style={{ color: 'var(--color-danger)' }} title="Squalifica">SQ</span>
  return (
    <span className="inline-flex items-center justify-end text-fg">
      P{pos}
      {moved !== null && <PositionsMoved moved={moved} />}
    </span>
  )
}

/** Posizioni guadagnate o perse dalla partenza: freccia verde in su, rossa in giù, lineetta grigia se uguali. */
function PositionsMoved({ moved }: { moved: number }) {
  if (moved === 0) {
    return (
      <span className="ml-2 inline-flex w-9 items-center justify-end text-faint" title="Stessa posizione della partenza">
        <Minus size={14} strokeWidth={2.5} aria-label="Nessuna posizione guadagnata o persa" />
      </span>
    )
  }
  const up = moved > 0
  const n = Math.abs(moved)
  const label = n === 1 ? `1 posizione ${up ? 'guadagnata' : 'persa'}` : `${n} posizioni ${up ? 'guadagnate' : 'perse'}`
  const Icon = up ? ArrowUp : ArrowDown
  return (
    <span className="ml-2 inline-flex w-9 items-center justify-end gap-0.5" style={{ color: up ? 'var(--color-best)' : 'var(--color-danger)' }} title={label}>
      <Icon size={14} strokeWidth={2.5} aria-hidden="true" />
      <span aria-label={label}>{n}</span>
    </span>
  )
}
