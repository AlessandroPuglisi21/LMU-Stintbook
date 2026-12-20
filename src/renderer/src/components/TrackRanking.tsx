import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useData } from '../store/data'
import { trackRanking, type TrackRankRow } from '../lib/field'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtDelta } from '../lib/format'
import { driverPath, sessionPath, fromHere } from '../lib/routes'
import { Section } from './Section'
import { LapTime } from './Time'
import { Helmet } from './Helmet'

const TOP = 10

/** Dove mi piazzo tra i piloti incontrati online su questa pista, con auto della stessa classe. */
export function TrackRanking({ track, carClass }: { track: string; carClass: string }) {
  const mine = useData((s) => s.mine)
  const playerName = useData((s) => s.playerName) ?? ''
  const navigate = useNavigate()
  const [showAll, setShowAll] = useState(false)
  const rows = useMemo(() => trackRanking(mine, track, carClass, playerName), [mine, track, carClass, playerName])

  const myIdx = rows.findIndex((r) => r.isMe)
  if (rows.length < 2 || myIdx < 0) return null

  const leader = rows[0]
  const label = classInfo(carClass).label
  const me = rows[myIdx]
  const visible: Array<{ row: TrackRankRow; pos: number } | 'gap'> = []
  rows.forEach((row, i) => {
    if (showAll || i < TOP || i === myIdx) {
      if (!showAll && i === myIdx && i > TOP) visible.push('gap')
      visible.push({ row, pos: i + 1 })
    }
  })

  const sentence =
    myIdx === 0
      ? `Con le ${label} hai il tempo migliore tra i ${rows.length} piloti incontrati qui.`
      : `Con le ${label} sei ${myIdx + 1}° su ${rows.length} piloti incontrati qui, a ${fmtDelta(me.time - leader.time)} dal più veloce (${leader.name}).`

  return (
    <Section aside={`Giro migliore di ognuno con le ${label}, nelle tue sessioni online su questa pista`}>
      <p className="mb-4 text-[15px]">{sentence}</p>
      <div className="-mx-3">
        <table className="sheet">
          <thead>
            <tr>
              <th className="w-12 text-left">Pos.</th>
              <th className="text-left">Pilota</th>
              <th className="text-right">Giro migliore</th>
              <th className="text-right">Distacco</th>
              <th className="text-left">Auto</th>
              <th className="text-right">Data</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((v) =>
              v === 'gap' ? (
                <tr key="gap">
                  <td colSpan={6} className="text-faint">…</td>
                </tr>
              ) : (
                <tr
                  key={v.row.name}
                  tabIndex={0}
                  className={`row-link ${v.row.isMe ? 'me-row' : ''}`}
                  onClick={() => navigate(sessionPath(v.row.sessionId), fromHere(track))}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(v.row.sessionId), fromHere(track))}
                  title="Apri la sessione di questo giro"
                >
                  <td className="num text-muted">{v.pos}</td>
                  <td className="max-w-[280px]">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Helmet name={v.row.name} />
                      <span className="truncate">
                        {v.row.isMe ? (
                          <>
                            {v.row.name}
                            <span className="ml-2 text-[11px] text-muted">tu</span>
                          </>
                        ) : (
                          <Link to={driverPath(v.row.name, v.row.sessionId)} {...fromHere(track)} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                            {v.row.name}
                          </Link>
                        )}
                      </span>
                    </span>
                  </td>
                  <td className="text-right">
                    <LapTime value={v.row.time} color={v.pos === 1 ? 'best' : 'none'} className="font-semibold" />
                  </td>
                  <td className="num text-right text-muted">{v.pos === 1 ? '' : fmtDelta(v.row.time - leader.time)}</td>
                  <td className="max-w-[240px] truncate text-muted">{v.row.car}</td>
                  <td className="text-right text-muted">{fmtDate(v.row.date)}</td>
                </tr>
              )
            )}
          </tbody>
        </table>
      </div>
      {rows.length > TOP && (
        <button type="button" className="link mt-3 text-[13px]" onClick={() => setShowAll((s) => !s)}>
          {showAll ? 'Mostra solo i primi 10' : `Mostra tutti i ${rows.length} piloti`}
        </button>
      )}
    </Section>
  )
}
