import { useReplaceParams } from '../lib/nav'
import { useMemo, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { ArrowUpRight } from 'lucide-react'
import { useData } from '../store/data'
import { buildRivals, sessionField, standings, type Meeting } from '../lib/field'
import { fmtDate, fmtDelta, plural, SESSION_TYPE_LABEL } from '../lib/format'
import { sessionPath, fromHere } from '../lib/routes'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { Figure } from '../components/Figure'
import { ClassBadge, TypeLabel } from '../components/Badges'
import { Gap, LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'
import { Helmet } from '../components/Helmet'
import { LapDuel } from '../components/LapDuel'
import { DriverTimes } from '../components/DriverTimes'
import { Select } from '../components/Select'
import { Pager, slicePage, usePage, useRowsPerPage } from '../components/Pager'
import { sessionTitle } from '../lib/stats'

const back = { to: '/piloti', label: 'Piloti' }

/** Etichetta di una sessione nel selettore del confronto. */
const meetingLabel = (m: Meeting): string => `${fmtDate(m.ms.date)}, ${m.ms.title ?? `${SESSION_TYPE_LABEL[m.ms.type]} a ${m.ms.track}`}`

export default function DriverDetail() {
  const { name: nameParam = '' } = useParams()
  const name = decodeURIComponent(nameParam)
  const [params, updateParams] = useReplaceParams()
  const sessionParam = params.get('sessione')
  const mine = useData((s) => s.mine)
  const playerName = useData((s) => s.playerName) ?? ''
  const rival = useMemo(() => buildRivals(mine, playerName).find((r) => r.name === name), [mine, playerName, name])

  // Con ?sessione= si può confrontare anche chi non è tra i piloti incontrati online (per esempio l'IA).
  const extra = useMemo<Meeting | null>(() => {
    if (!sessionParam || rival?.meetings.some((m) => m.ms.id === sessionParam)) return null
    const ms = mine.find((m) => m.id === sessionParam)
    if (!ms) return null
    const field = sessionField(ms.session, playerName)
    const me = field.find((e) => e.isMe)
    const them = field.find((e) => e.name === name && !e.isMe)
    if (!me || !them) return null
    const sameClass = them.driver.carClass === ms.carClass
    const list = standings(field, ms.type, sameClass ? ms.carClass : null)
    const pos = (e: typeof me): number | null => (list.indexOf(e) >= 0 ? list.indexOf(e) + 1 : null)
    return { ms, me, them, sameClass, myPos: pos(me), theirPos: pos(them) }
  }, [sessionParam, rival, mine, playerName, name])

  const meetings = useMemo(() => [...(rival?.meetings ?? []), ...(extra ? [extra] : [])].reverse(), [rival, extra])

  // Sessione del confronto: quella dell'indirizzo, altrimenti l'ultima nella stessa classe con un tempo per entrambi.
  const selected =
    meetings.find((m) => m.ms.id === sessionParam) ??
    meetings.find((m) => m.sameClass && m.me.stats.bestTime !== null && m.them.stats.bestTime !== null) ??
    meetings[0]

  const duelRef = useRef<HTMLDivElement>(null)
  const tableRef = useRef<HTMLDivElement>(null)
  const pageSize = useRowsPerPage(tableRef, 39, 8, true)
  const [pageParam, setPage] = usePage()
  const { items, page } = slicePage(meetings, pageParam, pageSize)

  const select = (id: string, scroll: boolean): void => {
    updateParams((next) => next.set('sessione', id))
    // Dalla tabella in fondo si torna in cima, dove ci sono i tempi della sessione scelta.
    if (scroll) duelRef.current?.closest('main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  if (!selected) {
    return (
      <Page title={name || 'Pilota'} back={back} lead={<Helmet name={name} size={64} />}>
        <EmptyState title="Nessuna sessione con questo pilota" />
      </Page>
    )
  }

  const sameClassCount = meetings.filter((m) => m.sameClass).length
  const theirClassList = standings(sessionField(selected.ms.session, playerName), selected.ms.type, selected.them.driver.carClass)
  const theirClassPos = theirClassList.indexOf(selected.them)
  const subtitle = rival
    ? `${plural(rival.meetings.length, 'sessione insieme', 'sessioni insieme')}, l'ultima il ${fmtDate(rival.last)}. Di solito con ${rival.cars[0]}.`
    : `${selected.them.isHuman ? 'Pilota' : 'Pilota dell\'IA'} in ${SESSION_TYPE_LABEL[selected.ms.type].toLowerCase()} a ${selected.ms.track}, con ${selected.them.driver.carType}.`

  return (
    <Page
      back={back}
      title={name}
      subtitle={subtitle}
      lead={<Helmet name={name} size={64} />}
      actions={
        <div className="flex flex-col items-end gap-2">
          {meetings.length > 1 && (
            <Select
              className="w-[380px]"
              label="Sessione"
              value={selected.ms.id}
              options={meetings.map((m) => ({ value: m.ms.id, label: meetingLabel(m) }))}
              onChange={(v) => select(v, false)}
            />
          )}
          <Link to={sessionPath(selected.ms.id)} {...fromHere(name)} className="link inline-flex items-center gap-1 whitespace-nowrap text-[13px]">
            Apri la sessione <ArrowUpRight size={14} />
          </Link>
        </div>
      }
    >
      <Section
        title="I suoi tempi"
        aside={`${sessionTitle(selected.ms)}, ${fmtDate(selected.ms.date)}`}
      >
        <DriverTimes ms={selected.ms} entry={selected.them} pos={theirClassPos >= 0 ? theirClassPos + 1 : null} of={theirClassList.length} />
      </Section>

      <div ref={duelRef} className="scroll-mt-4">
        <Section tour="driver-duel" title="Confronto con te" aside="Tutti i giri della sessione o un giro alla volta">
          {!selected.sameClass && (
            <p className="mb-4 text-[13px] text-muted">
              In questa sessione avevate auto di classi diverse ({selected.them.driver.carType}): i tempi non sono direttamente confrontabili.
            </p>
          )}
          <LapDuel key={`${selected.ms.id}|${name}`} ms={selected.ms} me={selected.me} them={selected.them} myPos={selected.myPos} theirPos={selected.theirPos} />
        </Section>
      </div>

      {meetings.length > 1 && (
        <Section
          title="Tutte le sessioni insieme"
          aside={sameClassCount < meetings.length ? 'Con classi diverse le posizioni sono assolute e i tempi non si confrontano' : 'Clic su una sessione per vederla qui sopra'}
        >
          {rival && (
            <section className="mb-6 grid grid-cols-4 gap-8">
              <Figure
                label="Davanti in gara"
                value={rival.races ? `${rival.racesAhead} su ${rival.races}` : '—'}
                note={rival.races ? 'gare nella stessa classe chiuse davanti' : 'Nessuna gara nella stessa classe'}
              />
              <Figure
                label="Più veloce sul giro"
                value={rival.laps ? `${rival.lapsFaster} su ${rival.laps}` : '—'}
                note={rival.laps ? 'sessioni in cui il tuo giro migliore era migliore' : 'Nessun tempo da confrontare'}
              />
              <Figure
                label="Distacco sul giro"
                value={<Gap value={rival.lapGap} className={rival.lapGap !== null && rival.lapGap >= -0.0005 ? 'text-fg' : ''} />}
                note={rival.lapGap === null ? undefined : rival.lapGap < 0 ? 'di solito sei più veloce' : 'di solito perdi qualcosa'}
              />
              <Figure
                label="Distacco sul passo gara"
                value={<Gap value={rival.paceGap} className={rival.paceGap !== null && rival.paceGap >= -0.0005 ? 'text-fg' : ''} />}
                note={rival.paceGap === null ? 'Serve una gara con 3 giri puliti a testa' : 'media dei giri puliti, valore tipico'}
              />
            </section>
          )}

          <div ref={tableRef} className="-mx-3">
            <table className="sheet">
              <thead>
                <tr>
                  <th className="text-left">Data</th>
                  <th className="text-left">Tipo</th>
                  <th className="text-left">Pista</th>
                  <th className="text-left">La sua auto</th>
                  <th className="text-right">Tu</th>
                  <th className="text-right">{name.split(' ')[0]}</th>
                  <th className="text-right">Tuo giro</th>
                  <th className="text-right">Suo giro</th>
                  <th className="text-right">Differenza</th>
                  <th className="text-right">Tuo passo</th>
                  <th className="text-right">Suo passo</th>
                  <th className="w-8" aria-label="Apri" />
                </tr>
              </thead>
              <tbody>
                {items.map((m) => {
                  const myStats = m.me.stats
                  const theirs = m.them.stats
                  const lapDiff = m.sameClass && myStats.bestTime !== null && theirs.bestTime !== null ? myStats.bestTime - theirs.bestTime : null
                  const meAhead = m.myPos !== null && m.theirPos !== null && m.myPos < m.theirPos
                  return (
                    <tr
                      key={m.ms.id}
                      tabIndex={0}
                      className={`row-link ${m === selected ? 'me-row' : ''}`}
                      onClick={() => select(m.ms.id, true)}
                      onKeyDown={(e) => e.key === 'Enter' && select(m.ms.id, true)}
                      title="Mostra questa sessione qui sopra"
                    >
                      <td>{fmtDate(m.ms.date)}</td>
                      <td><TypeLabel type={m.ms.type} /></td>
                      <td className="max-w-[220px] truncate">{m.ms.track}</td>
                      <td className="max-w-[240px] truncate text-muted">
                        {m.them.driver.carType}
                        {!m.sameClass && <ClassBadge carClass={m.them.driver.carClass} className="ml-2 text-faint" />}
                      </td>
                      <td className={`num text-right ${meAhead ? 'font-semibold text-fg' : 'text-muted'}`}>{m.myPos ? `P${m.myPos}` : '—'}</td>
                      <td className={`num text-right ${!meAhead && m.theirPos !== null ? 'font-semibold text-fg' : 'text-muted'}`}>
                        {m.theirPos ? `P${m.theirPos}` : '—'}
                      </td>
                      <td className="text-right"><LapTime value={myStats.bestTime} /></td>
                      <td className="text-right"><LapTime value={theirs.bestTime} className="text-muted" /></td>
                      <td className="text-right" title={lapDiff !== null ? `Tu ${fmtDelta(lapDiff)}` : undefined}>
                        {m.sameClass ? <Gap value={lapDiff} /> : <span className="text-[12px] text-faint">altra classe</span>}
                      </td>
                      <td className="text-right"><LapTime value={myStats.paceMean} className="text-muted" /></td>
                      <td className="text-right"><LapTime value={theirs.paceMean} className="text-muted" /></td>
                      <td className="text-right">
                        <Link
                          to={sessionPath(m.ms.id)}
                          {...fromHere(name)}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-grid h-6 w-6 place-items-center rounded-md text-faint transition-colors hover:bg-ink-800 hover:text-fg"
                          aria-label="Apri la sessione"
                          title="Apri la sessione"
                        >
                          <ArrowUpRight size={14} />
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div className="px-3">
              <Pager page={page} pageSize={pageSize} total={meetings.length} onPage={setPage} noun={['sessione', 'sessioni']} />
            </div>
          </div>
        </Section>
      )}
    </Page>
  )
}
