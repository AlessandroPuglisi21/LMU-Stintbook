import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useData } from '../store/data'
import { buildRivals } from '../lib/field'
import { fmtDate, fmtDelta, plural } from '../lib/format'
import { sessionPath } from '../lib/routes'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { Figure } from '../components/Figure'
import { ClassBadge, TypeLabel } from '../components/Badges'
import { Gap, LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'

const back = { to: '/piloti', label: 'Piloti' }

export default function DriverDetail() {
  const { name: nameParam = '' } = useParams()
  const name = decodeURIComponent(nameParam)
  const mine = useData((s) => s.mine)
  const playerName = useData((s) => s.playerName) ?? ''
  const navigate = useNavigate()
  const rival = useMemo(() => buildRivals(mine, playerName).find((r) => r.name === name), [mine, playerName, name])

  if (!rival) {
    return (
      <Page title={name || 'Pilota'} back={back}>
        <EmptyState title="Nessuna sessione con questo pilota" />
      </Page>
    )
  }

  const meetings = [...rival.meetings].reverse()
  const sameClassCount = rival.meetings.filter((m) => m.sameClass).length

  return (
    <Page
      back={back}
      title={rival.name}
      subtitle={`${plural(rival.meetings.length, 'sessione insieme', 'sessioni insieme')}, l'ultima il ${fmtDate(rival.last)}. Di solito con ${rival.cars[0]}.`}
    >
      <section className="grid grid-cols-4 gap-8">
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
          note={rival.lapGap === null ? undefined : rival.lapGap < 0 ? 'di solito sei più veloce' : 'di solito sei più lento'}
        />
        <Figure
          label="Distacco sul passo gara"
          value={<Gap value={rival.paceGap} className={rival.paceGap !== null && rival.paceGap >= -0.0005 ? 'text-fg' : ''} />}
          note={rival.paceGap === null ? 'Serve una gara con 3 giri puliti a testa' : 'media dei giri puliti, valore tipico'}
        />
      </section>

      <Section
        title="Sessioni insieme"
        aside={sameClassCount < rival.meetings.length ? 'Con classi diverse le posizioni sono assolute e i tempi non si confrontano' : undefined}
      >
        <div className="-mx-3">
          <table className="sheet">
            <thead>
              <tr>
                <th className="text-left">Data</th>
                <th className="text-left">Tipo</th>
                <th className="text-left">Pista</th>
                <th className="text-left">La sua auto</th>
                <th className="text-right">Tu</th>
                <th className="text-right">{rival.name.split(' ')[0]}</th>
                <th className="text-right">Tuo giro</th>
                <th className="text-right">Suo giro</th>
                <th className="text-right">Differenza</th>
                <th className="text-right">Tuo passo</th>
                <th className="text-right">Suo passo</th>
              </tr>
            </thead>
            <tbody>
              {meetings.map((m) => {
                const mine = m.me.stats
                const theirs = m.them.stats
                const lapDiff = m.sameClass && mine.bestTime !== null && theirs.bestTime !== null ? mine.bestTime - theirs.bestTime : null
                const meAhead = m.myPos !== null && m.theirPos !== null && m.myPos < m.theirPos
                return (
                  <tr
                    key={m.ms.id}
                    tabIndex={0}
                    className="row-link"
                    onClick={() => navigate(sessionPath(m.ms.id))}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(m.ms.id))}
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
                    <td className="text-right"><LapTime value={mine.bestTime} /></td>
                    <td className="text-right"><LapTime value={theirs.bestTime} className="text-muted" /></td>
                    <td className="text-right" title={lapDiff !== null ? `Tu ${fmtDelta(lapDiff)}` : undefined}>
                      {m.sameClass ? <Gap value={lapDiff} /> : <span className="text-[12px] text-faint">altra classe</span>}
                    </td>
                    <td className="text-right"><LapTime value={mine.paceMean} className="text-muted" /></td>
                    <td className="text-right"><LapTime value={theirs.paceMean} className="text-muted" /></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Section>
    </Page>
  )
}
