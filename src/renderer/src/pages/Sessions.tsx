import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { useData } from '../store/data'
import { PERIOD_DAYS, PERIOD_LABEL, useUi, type Period, type SessionSortKey } from '../store/ui'
import { uniqueSorted, type MySession } from '../lib/stats'
import { myPlacing } from '../lib/field'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtTime } from '../lib/format'
import { sessionPath } from '../lib/routes'
import type { SessionType } from '../lib/types'
import { Page } from '../components/Page'
import { Select } from '../components/Select'
import { Segmented } from '../components/Segmented'
import { SortHeader } from '../components/SortHeader'
import { ClassBadge, TypeLabel } from '../components/Badges'
import { Delta, LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'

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
  const combos = useData((s) => s.combos)
  const playerName = useData((s) => s.playerName) ?? ''
  const filters = useUi((s) => s.sessionFilters)
  const setFilters = useUi((s) => s.setSessionFilters)
  const reset = useUi((s) => s.resetSessionFilters)
  const sort = useUi((s) => s.sessionSort)
  const setSort = useUi((s) => s.setSessionSort)
  const navigate = useNavigate()

  const options = useMemo(() => {
    const classes = [...new Set(mine.map((m) => m.carClass))].sort((a, b) => classInfo(a).order - classInfo(b).order)
    return {
      tracks: uniqueSorted(mine.map((m) => m.track)).map((v) => ({ value: v, label: v })),
      cars: uniqueSorted(mine.filter((m) => !filters.carClass || m.carClass === filters.carClass).map((m) => m.car)).map((v) => ({ value: v, label: v })),
      classes: classes.map((c) => ({ value: c, label: classInfo(c).label }))
    }
  }, [mine, filters.carClass])

  const rows = useMemo(() => {
    const days = PERIOD_DAYS[filters.period]
    const since = days === null ? 0 : Date.now() - days * 86400000
    const list: Row[] = mine
      .filter(
        (m) =>
          (!filters.track || m.track === filters.track) &&
          (!filters.car || m.car === filters.car) &&
          (!filters.carClass || m.carClass === filters.carClass) &&
          (!filters.type || m.type === filters.type) &&
          m.date >= since
      )
      .map((ms) => {
        const pb = combos.get(ms.key)?.bestLap?.time ?? null
        return { ms, delta: ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null, placing: myPlacing(ms, playerName) }
      })
    const dir = sort.dir === 'asc' ? 1 : -1
    return list.sort((a, b) => compare(a, b, sort.key) * dir || b.ms.date - a.ms.date)
  }, [mine, combos, filters, sort, playerName])

  const active = Boolean(filters.track || filters.car || filters.carClass || filters.type || filters.period !== 'all')

  return (
    <Page title="Sessioni" subtitle={active ? `${rows.length} di ${mine.length} sessioni` : `${mine.length} sessioni`}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Tipo di sessione" value={filters.type} options={TYPE_OPTIONS} onChange={(v) => setFilters({ type: v })} />
          <Select className="w-56" label="Pista" value={filters.track} allLabel="Tutte le piste" options={options.tracks} onChange={(v) => setFilters({ track: v })} />
          <Select className="w-56" label="Auto" value={filters.car} allLabel="Tutte le auto" options={options.cars} onChange={(v) => setFilters({ car: v })} />
          <Select className="w-40" label="Classe" value={filters.carClass} allLabel="Tutte le classi" options={options.classes} onChange={(v) => setFilters({ carClass: v, car: '' })} />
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
            Prova ad allargare il periodo o a togliere un filtro.
          </EmptyState>
        ) : (
          <div className="-mx-3">
            <table className="sheet">
              <thead className="sticky top-0 z-10 bg-ink-950">
                <tr>
                  <SortHeader label="Data" sortKey="date" current={sort} onSort={setSort} />
                  <SortHeader label="Tipo" sortKey="type" current={sort} onSort={setSort} />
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
                {rows.map(({ ms, delta, placing }) => (
                  <tr
                    key={ms.id}
                    tabIndex={0}
                    onClick={() => navigate(sessionPath(ms.id))}
                    onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(ms.id))}
                    className="row-link"
                  >
                    <td>
                      {fmtDate(ms.date)}
                      <span className="num ml-2 text-faint">{fmtTime(ms.date)}</span>
                    </td>
                    <td><TypeLabel type={ms.type} /></td>
                    <td className="max-w-[260px] truncate">{ms.track}</td>
                    <td className="max-w-[240px] truncate text-muted">{ms.car}</td>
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
          </div>
        )}
      </div>
    </Page>
  )
}
