import { useEffect, useMemo, useRef } from 'react'
import { Link, useNavigate } from 'react-router'
import { useData } from '../store/data'
import { PERIOD_DAYS, PERIOD_LABEL, useUi, type Period, type SessionSortKey } from '../store/ui'
import type { MySession } from '../lib/stats'
import { filterContext, hasContext } from '../lib/context'
import { mapOf } from '../lib/catalog'
import { TrackMap } from '../components/TrackMap'
import { myPlacing } from '../lib/field'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtTime } from '../lib/format'
import { sessionPath, fromHere } from '../lib/routes'
import type { SessionType } from '../lib/types'
import { Page } from '../components/Page'
import { Select } from '../components/Select'
import { Segmented } from '../components/Segmented'
import { SortHeader } from '../components/SortHeader'
import { ClassBadge, ModeIcon, TypeLabel } from '../components/Badges'
import { Delta, LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'
import { Pager, slicePage, usePage, useRowsPerPage } from '../components/Pager'

interface Row {
  ms: MySession
  delta: number | null
  placing: { pos: number; of: number } | null
}

function compare(a: Row, b: Row, key: SessionSortKey): number {
  const nullsLast = (x: number | null, y: number | null): number =>
    x === null && y === null ? 0 : x === null ? 1 : y === null ? -1 : x - y
  switch (key) {
    case 'date':
      return a.ms.date - b.ms.date
    case 'type':
      return a.ms.type.localeCompare(b.ms.type)
    case 'track':
      return a.ms.track.localeCompare(b.ms.track, 'it')
    case 'car':
      return a.ms.car.localeCompare(b.ms.car, 'it')
    case 'carClass':
      return classInfo(a.ms.carClass).order - classInfo(b.ms.carClass).order
    case 'laps':
      return a.ms.laps.length - b.ms.laps.length
    case 'pos':
      return nullsLast(a.placing?.pos ?? null, b.placing?.pos ?? null)
    case 'best':
      return nullsLast(a.ms.bestTime, b.ms.bestTime)
    case 'delta':
      return nullsLast(a.delta, b.delta)
  }
}

const TYPE_OPTIONS: Array<{ value: SessionType | ''; label: string }> = [
  { value: '', label: 'Tutte' },
  { value: 'P', label: 'Prove' },
  { value: 'Q', label: 'Qualifica' },
  { value: 'R', label: 'Gara' }
]

export default function Sessions() {
  const mine = useData((s) => s.mine)
  const hiddenCount = useData((s) => s.hidden.length)
  const combos = useData((s) => s.combos)
  const playerName = useData((s) => s.playerName) ?? ''
  const filters = useUi((s) => s.sessionFilters)
  const setFilters = useUi((s) => s.setSessionFilters)
  const reset = useUi((s) => s.resetSessionFilters)
  const sort = useUi((s) => s.sessionSort)
  const setSort = useUi((s) => s.setSessionSort)
  const navigate = useNavigate()

  const ctx = useUi((s) => s.ctx)

  const rows = useMemo(() => {
    const days = PERIOD_DAYS[filters.period]
    const since = days === null ? 0 : Date.now() - days * 86400000
    const list: Row[] = filterContext(mine, ctx)
      .filter((m) => (!filters.type || m.type === filters.type) && m.date >= since)
      .map((ms) => {
        const pb = combos.get(ms.key)?.bestLap?.time ?? null
        return { ms, delta: ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null, placing: myPlacing(ms, playerName) }
      })
    const dir = sort.dir === 'asc' ? 1 : -1
    return list.sort((a, b) => compare(a, b, sort.key) * dir || b.ms.date - a.ms.date)
  }, [mine, combos, filters, sort, playerName, ctx])

  const tableRef = useRef<HTMLDivElement>(null)
  const pageSize = useRowsPerPage(tableRef, 52)
  const [pageParam, setPage] = usePage()
  const { items, page } = slicePage(rows, pageParam, pageSize)

  // Filtri, ordinamento o contesto cambiati: si riparte dalla prima pagina (non al primo render,
  // così tornando dal dettaglio di una sessione si ritrova la pagina di prima).
  const viewKey = JSON.stringify([filters, sort, ctx])
  const lastKey = useRef(viewKey)
  useEffect(() => {
    if (lastKey.current === viewKey) return
    lastKey.current = viewKey
    setPage(1)
  }, [viewKey, setPage])

  const active = Boolean(filters.type || filters.period !== 'all')
  const narrowed = active || hasContext(ctx)

  return (
    <Page
      title="Sessioni"
      subtitle={
        <>
          {narrowed ? `${rows.length} di ${mine.length} sessioni` : `${mine.length} sessioni`}
          {hiddenCount > 0 && (
            <>
              {', '}
              <Link to="/impostazioni" className="link">
                {hiddenCount === 1 ? '1 nascosta' : `${hiddenCount} nascoste`}
              </Link>
            </>
          )}
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Tipo di sessione" value={filters.type} options={TYPE_OPTIONS} onChange={(v) => setFilters({ type: v })} />
          <Select
            className="w-44"
            label="Periodo"
            value={filters.period === 'all' ? '' : filters.period}
            allLabel={PERIOD_LABEL.all}
            options={(['7d', '30d', '90d', '365d'] as Period[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
            onChange={(v) => setFilters({ period: (v || 'all') as Period })}
          />
          {active && (
            <button type="button" onClick={reset} className="link ml-2 text-[13px]">
              Azzera filtri
            </button>
          )}
        </div>

        {rows.length === 0 ? (
          <EmptyState title="Nessuna sessione con questi filtri" action={<Button onClick={reset}>Azzera filtri</Button>}>
            Prova ad allargare il periodo, a togliere un filtro o a cambiare classe, auto o pista in alto.
          </EmptyState>
        ) : (
          <div ref={tableRef} data-tour="sessions" className="-mx-3">
            <table className="sheet sheet-lg">
              <thead>
                <tr>
                  <th className="w-8" aria-label="Online o giocatore singolo" />
                  <SortHeader label="Data" sortKey="date" current={sort} onSort={setSort} />
                  <SortHeader label="Tipo" sortKey="type" current={sort} onSort={setSort} />
                  <th className="w-14" aria-label="Mappa" />
                  <SortHeader label="Pista" sortKey="track" current={sort} onSort={setSort} />
                  <SortHeader label="Auto" sortKey="car" current={sort} onSort={setSort} />
                  <SortHeader label="Classe" sortKey="carClass" current={sort} onSort={setSort} />
                  <SortHeader label="Giri" sortKey="laps" current={sort} onSort={setSort} align="right" />
                  <SortHeader label="Posizione" sortKey="pos" current={sort} onSort={setSort} align="right" />
                  <SortHeader label="Giro migliore" sortKey="best" current={sort} onSort={setSort} align="right" />
                  <SortHeader label="Dal record" sortKey="delta" current={sort} onSort={setSort} align="right" />
                </tr>
              </thead>
              <tbody>
                {items.map(({ ms, delta, placing }) => (
                  <tr
                    key={ms.id}
                    tabIndex={0}
                    onClick={() => navigate(sessionPath(ms.id), fromHere('Sessioni'))}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(ms.id), fromHere('Sessioni'))}
                    className="row-link"
                  >
                    <td className="!pr-0">
                      <ModeIcon online={ms.session.setting === 'Multiplayer'} />
                    </td>
                    <td>
                      {fmtDate(ms.date)}
                      <span className="num ml-2 text-faint">{fmtTime(ms.date)}</span>
                    </td>
                    <td><TypeLabel type={ms.type} /></td>
                    <td className="!py-2">
                      <TrackMap {...mapOf(ms)} size={36} weight={1.5} draw={false} color="var(--color-muted)" />
                    </td>
                    <td className="max-w-[320px] truncate">
                      {ms.title ? (
                        <>
                          <span className="font-medium text-fg">{ms.title}</span>
                          <span className="ml-2 text-faint">{ms.track}</span>
                        </>
                      ) : (
                        ms.track
                      )}
                    </td>
                    <td className="max-w-[250px] truncate text-muted" title={ms.car}>{ms.car}</td>
                    <td className="text-muted"><ClassBadge carClass={ms.carClass} /></td>
                    <td className="num text-right text-muted">{ms.laps.length}</td>
                    <td className="num text-right" title={placing ? `Posizione nella tua classe su ${placing.of} piloti` : undefined}>
                      {placing ? (
                        <>
                          <span className={placing.pos <= 3 ? 'text-fg' : 'text-muted'}>P{placing.pos}</span>
                          <span className="text-faint"> / {placing.of}</span>
                        </>
                      ) : (
                        <span className="text-faint">—</span>
                      )}
                    </td>
                    <td className="text-right">
                      <LapTime value={ms.bestTime} color={delta !== null && Math.abs(delta) < 0.0005 ? 'pb' : 'none'} />
                    </td>
                    <td className="text-right"><Delta value={delta} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-3">
              <Pager page={page} pageSize={pageSize} total={rows.length} onPage={setPage} noun={['sessione', 'sessioni']} />
            </div>
          </div>
        )}
      </div>
    </Page>
  )
}
