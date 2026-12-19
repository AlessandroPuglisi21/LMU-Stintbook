import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useData } from '../store/data'
import { trackSummaries } from '../lib/stats'
import { fmtDate, fmtInt, fmtLength } from '../lib/format'
import { trackPath } from '../lib/routes'
import { Page } from '../components/Page'
import { LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'

export default function Tracks() {
  const mine = useData((s) => s.mine)
  const navigate = useNavigate()
  const tracks = useMemo(() => trackSummaries(mine), [mine])

  return (
    <Page title="Piste" subtitle="Scegli una pista per vedere la classifica dei tuoi tempi e come stai migliorando.">
      {tracks.length === 0 ? (
        <EmptyState title="Nessuna pista ancora" />
      ) : (
        <div className="-mx-3">
          <table className="sheet">
            <thead>
              <tr>
                <th className="text-left">Pista</th>
                <th className="text-right">Sessioni</th>
                <th className="text-right">Giri</th>
                <th className="text-right">Km</th>
                <th className="text-right">Record</th>
                <th className="text-left">Con</th>
                <th className="text-right">Ultima volta</th>
              </tr>
            </thead>
            <tbody>
              {tracks.map((t) => (
                <tr key={t.track} className="row-link" tabIndex={0} onClick={() => navigate(trackPath(t.track))} onKeyDown={(e) => e.key === 'Enter' && navigate(trackPath(t.track))}>
                  <td>
                    <div className="text-[14px]">{t.track}</div>
                    <div className="text-[12px] text-faint">
                      {t.venue !== t.track ? `${t.venue}, ` : ''}
                      {fmtLength(t.sessions[0].session.trackLength)}
                    </div>
                  </td>
                  <td className="num text-right text-muted">{t.sessions.length}</td>
                  <td className="num text-right text-muted">{fmtInt(t.laps)}</td>
                  <td className="num text-right text-muted">{fmtInt(t.km)}</td>
                  <td className="text-right">
                    <LapTime value={t.best?.time} className="text-[15px] font-semibold" />
                  </td>
                  <td className="max-w-[220px] truncate text-muted">{t.bestCar ?? '—'}</td>
                  <td className="text-right text-muted">{fmtDate(t.lastDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Page>
  )
}
