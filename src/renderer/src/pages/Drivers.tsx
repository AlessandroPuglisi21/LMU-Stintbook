import { useEffect, useMemo, useRef } from 'react'
import { useNavigate } from 'react-router'
import { useData } from '../store/data'
import { useUi, type DriverSortKey } from '../store/ui'
import { buildRivals, type Rival } from '../lib/field'
import { filterContext, hasContext } from '../lib/context'
import { fmtDate, plural } from '../lib/format'
import { driverPath, fromHere } from '../lib/routes'
import { Page } from '../components/Page'
import { SortHeader } from '../components/SortHeader'
import { Gap } from '../components/Time'
import { EmptyState } from '../components/EmptyState'
import { Helmet } from '../components/Helmet'
import { Pager, slicePage, usePage, useRowsPerPage } from '../components/Pager'

function compare(a: Rival, b: Rival, key: DriverSortKey): number {
  const nullsLast = (x: number | null, y: number | null): number =>
    x === null && y === null ? 0 : x === null ? 1 : y === null ? -1 : x - y
  switch (key) {
    case 'name':
      return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' })
    case 'sessions':
      return a.meetings.length - b.meetings.length
    case 'races':
      return a.races - b.races || a.racesAhead - b.racesAhead
    case 'laps':
      return a.laps - b.laps || a.lapsFaster - b.lapsFaster
    case 'gap':
      return nullsLast(a.lapGap, b.lapGap)
    case 'last':
      return a.last - b.last
  }
}

/** "3 su 5" oppure un trattino se non ci sono confronti. */
function Score({ won, of }: { won: number; of: number }) {
  if (of === 0) return <span className="text-faint">—</span>
  return (
    <span className="num">
      <span className={won * 2 > of ? 'text-fg' : 'text-muted'}>{won}</span>
      <span className="text-faint"> su {of}</span>
    </span>
  )
}

export default function Drivers() {
  const mine = useData((s) => s.mine)
  const playerName = useData((s) => s.playerName) ?? ''
  const query = useUi((s) => s.driverQuery)
  const setQuery = useUi((s) => s.setDriverQuery)
  const sort = useUi((s) => s.driverSort)
  const setSort = useUi((s) => s.setDriverSort)
  const navigate = useNavigate()

  const ctx = useUi((s) => s.ctx)
  const scoped = useMemo(() => filterContext(mine, ctx), [mine, ctx])
  const rivals = useMemo(() => buildRivals(scoped, playerName), [scoped, playerName])
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    const dir = sort.dir === 'asc' ? 1 : -1
    return rivals
      .filter((r) => !q || r.name.toLowerCase().includes(q))
      .sort((a, b) => compare(a, b, sort.key) * dir || b.meetings.length - a.meetings.length || b.last - a.last)
  }, [rivals, query, sort])

  const tableRef = useRef<HTMLDivElement>(null)
  const pageSize = useRowsPerPage(tableRef, 39)
  const [pageParam, setPage] = usePage()
  const { items, page } = slicePage(rows, pageParam, pageSize)
  const viewKey = JSON.stringify([query, sort, ctx])
  const lastKey = useRef(viewKey)
  useEffect(() => {
    if (lastKey.current === viewKey) return
    lastKey.current = viewKey
    setPage(1)
  }, [viewKey, setPage])

  const onlineSessions = scoped.filter((m) => m.session.setting === 'Multiplayer').length

  return (
    <Page
      title="Piloti"
      subtitle={`${plural(rivals.length, 'pilota incontrato', 'piloti incontrati')} online in ${plural(onlineSessions, 'sessione', 'sessioni')}${hasContext(ctx) ? ' con la scelta in alto' : ''}. I confronti contano solo chi era nella tua classe.`}
      actions={
        <label className="w-64">
          <span className="sr-only">Cerca un pilota</span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cerca un pilota"
            className="h-8 w-full rounded-lg bg-ink-850 px-3 text-[13px] text-fg outline-none placeholder:text-faint hover:bg-ink-800 focus-visible:bg-ink-800"
          />
        </label>
      }
    >
      {rivals.length === 0 ? (
        <EmptyState title="Nessun pilota incontrato online">Gli altri piloti compaiono qui dopo la prima sessione multiplayer.</EmptyState>
      ) : rows.length === 0 ? (
        <EmptyState title={`Nessun pilota con "${query}" nel nome`} />
      ) : (
        <div ref={tableRef} data-tour="drivers" className="-mx-3">
          <table className="sheet">
            <thead>
              <tr>
                <SortHeader label="Pilota" sortKey="name" current={sort} onSort={setSort} />
                <th className="text-left">Auto</th>
                <SortHeader label="Sessioni" sortKey="sessions" current={sort} onSort={setSort} align="right" />
                <SortHeader label="Davanti in gara" sortKey="races" current={sort} onSort={setSort} align="right" />
                <SortHeader label="Più veloce sul giro" sortKey="laps" current={sort} onSort={setSort} align="right" />
                <SortHeader label="Distacco sul giro" sortKey="gap" current={sort} onSort={setSort} align="right" />
                <SortHeader label="Ultima volta" sortKey="last" current={sort} onSort={setSort} align="right" />
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr
                  key={r.name}
                  tabIndex={0}
                  className="row-link"
                  onClick={() => navigate(driverPath(r.name), fromHere('Piloti'))}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(driverPath(r.name), fromHere('Piloti'))}
                >
                  <td className="max-w-[260px] font-medium">
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Helmet name={r.name} />
                      <span className="truncate">{r.name}</span>
                    </span>
                  </td>
                  <td className="max-w-[220px] truncate text-muted">{r.cars[0]}{r.cars.length > 1 ? ` e altre ${r.cars.length - 1}` : ''}</td>
                  <td className="num text-right text-muted">{r.meetings.length}</td>
                  <td className="text-right"><Score won={r.racesAhead} of={r.races} /></td>
                  <td className="text-right"><Score won={r.lapsFaster} of={r.laps} /></td>
                  <td className="text-right" title="Mediana di (tuo giro migliore − suo) nelle sessioni nella stessa classe">
                    <Gap value={r.lapGap} />
                  </td>
                  <td className="text-right text-muted">{fmtDate(r.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-3">
            <Pager page={page} pageSize={pageSize} total={rows.length} onPage={setPage} noun={['pilota', 'piloti']} />
          </div>
        </div>
      )}
    </Page>
  )
}
