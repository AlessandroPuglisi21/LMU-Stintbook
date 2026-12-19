import { useMemo } from 'react'
import { useNavigate } from 'react-router'
import { RotateCcw, SearchX } from 'lucide-react'
import { useData } from '../store/data'
import { PERIOD_DAYS, PERIOD_LABEL, useUi, type Period, type SessionSortKey } from '../store/ui'
import { uniqueSorted, type MySession } from '../lib/stats'
import { classInfo } from '../lib/classes'
import { fmtDate, fmtTime, SESSION_TYPE_LABEL } from '../lib/format'
import { sessionPath } from '../lib/routes'
import type { SessionType } from '../lib/types'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { Select } from '../components/Select'
import { SortHeader } from '../components/SortHeader'
import { ClassBadge, TypeBadge } from '../components/Badges'
import { Delta, LapTime } from '../components/Time'
import { EmptyState } from '../components/EmptyState'
import { Button } from '../components/Button'

interface Row {
  ms: MySession
  pb: number | null
  delta: number | null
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
    case 'best':
      return nullsLast(a.ms.bestTime, b.ms.bestTime)
    case 'delta':
      return nullsLast(a.delta, b.delta)
  }
}

export default function Sessions() {
  const mine = useData((s) => s.mine)
  const combos = useData((s) => s.combos)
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
      cars: uniqueSorted(
        mine.filter((m) => !filters.carClass || m.carClass === filters.carClass).map((m) => m.car)
      ).map((v) => ({ value: v, label: v })),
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
        return { ms, pb, delta: ms.bestTime !== null && pb !== null ? ms.bestTime - pb : null }
      })
    const dir = sort.dir === 'asc' ? 1 : -1
    return list.sort((a, b) => compare(a, b, sort.key) * dir || b.ms.date - a.ms.date)
  }, [mine, combos, filters, sort])

  const active = Boolean(filters.track || filters.car || filters.carClass || filters.type || filters.period !== 'all')

  return (
    <Page title="Sessioni" subtitle={`${rows.length} di ${mine.length} sessioni`}>
      <div className="grid grid-cols-[1.4fr_1.4fr_1fr_1fr_1fr_auto] items-end gap-3">
        <Select label="Pista" value={filters.track} allLabel="Tutte le piste" options={options.tracks} onChange={(v) => setFilters({ track: v })} />
        <Select label="Auto" value={filters.car} allLabel="Tutte le auto" options={options.cars} onChange={(v) => setFilters({ car: v })} />
        <Select
          label="Classe"
          value={filters.carClass}
          allLabel="Tutte le classi"
          options={options.classes}
          onChange={(v) => setFilters({ carClass: v, car: '' })}
        />
        <Select
          label="Tipo"
          value={filters.type}
          allLabel="Tutti i tipi"
          options={(['P', 'Q', 'R'] as SessionType[]).map((t) => ({ value: t, label: SESSION_TYPE_LABEL[t] }))}
          onChange={(v) => setFilters({ type: v as SessionType | '' })}
        />
        <Select
          label="Periodo"
          value={filters.period === 'all' ? '' : filters.period}
          allLabel={PERIOD_LABEL.all}
          options={(['7d', '30d', '90d', '365d'] as Period[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))}
          onChange={(v) => setFilters({ period: (v || 'all') as Period })}
        />
        <Button icon={RotateCcw} variant="ghost" onClick={reset} disabled={!active}>
          Azzera
        </Button>
      </div>

      <Card bodyClassName="p-0">
        {rows.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Nessuna sessione con questi filtri"
            action={
              <Button icon={RotateCcw} onClick={reset}>
                Azzera i filtri
              </Button>
            }
          >
            Prova ad allargare il periodo o a togliere un filtro.
          </EmptyState>
        ) : (
          <table className="w-full text-[13px]">
            <thead className="sticky top-0 z-10 border-b border-ink-700 bg-ink-900 text-[12px] text-muted">
              <tr>
                <SortHeader label="Data" sortKey="date" current={sort} onSort={setSort} className="pl-5" />
                <SortHeader label="Tipo" sortKey="type" current={sort} onSort={setSort} />
                <SortHeader label="Pista" sortKey="track" current={sort} onSort={setSort} />
                <SortHeader label="Auto" sortKey="car" current={sort} onSort={setSort} />
                <SortHeader label="Classe" sortKey="carClass" current={sort} onSort={setSort} />
                <SortHeader label="Giri" sortKey="laps" current={sort} onSort={setSort} align="right" />
                <SortHeader label="Giro migliore" sortKey="best" current={sort} onSort={setSort} align="right" />
                <SortHeader label="Dal PB" sortKey="delta" current={sort} onSort={setSort} align="right" className="pr-5" />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ ms, delta }) => (
                <tr
                  key={ms.id}
                  tabIndex={0}
                  onClick={() => navigate(sessionPath(ms.id))}
                  onKeyDown={(e) => e.key === 'Enter' && navigate(sessionPath(ms.id))}
                  className="cursor-pointer border-b border-ink-700/50 transition-colors last:border-0 hover:bg-ink-800 focus-visible:bg-ink-800"
                >
                  <td className="py-2.5 pl-5 pr-3">
                    <span className="text-fg/90">{fmtDate(ms.date)}</span>
                    <span className="num ml-2 text-[12px] text-muted">{fmtTime(ms.date)}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <TypeBadge type={ms.type} />
                  </td>
                  <td className="max-w-[260px] truncate px-3 py-2.5 text-fg">{ms.track}</td>
                  <td className="max-w-[240px] truncate px-3 py-2.5 text-fg/85">{ms.car}</td>
                  <td className="px-3 py-2.5">
                    <ClassBadge carClass={ms.carClass} />
                  </td>
                  <td className="num px-3 py-2.5 text-right text-fg/85">
                    {ms.laps.length}
                    <span className="text-faint">/{ms.validLaps.length}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <LapTime value={ms.bestTime} color={delta !== null && Math.abs(delta) < 0.0005 ? 'pb' : 'none'} />
                  </td>
                  <td className="py-2.5 pl-3 pr-5 text-right">
                    <Delta value={delta} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
      <p className="label -mt-2">Giri: totali / con tempo valido. Il PB è il tuo miglior giro di sempre sulla stessa pista con la stessa auto.</p>
    </Page>
  )
}
