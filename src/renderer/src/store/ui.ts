import { create } from 'zustand'
import type { SessionType } from '../lib/types'

export type Period = 'all' | '7d' | '30d' | '90d' | '365d'

export interface SessionFilters {
  track: string
  car: string
  carClass: string
  type: SessionType | ''
  period: Period
}

export type SessionSortKey = 'date' | 'type' | 'track' | 'car' | 'carClass' | 'laps' | 'pos' | 'best' | 'delta'

export type DriverSortKey = 'name' | 'sessions' | 'races' | 'laps' | 'gap' | 'last'

interface UiState {
  sessionFilters: SessionFilters
  sessionSort: { key: SessionSortKey; dir: 'asc' | 'desc' }
  setSessionFilters(patch: Partial<SessionFilters>): void
  resetSessionFilters(): void
  setSessionSort(key: SessionSortKey): void
  driverQuery: string
  driverSort: { key: DriverSortKey; dir: 'asc' | 'desc' }
  setDriverQuery(q: string): void
  setDriverSort(key: DriverSortKey): void
}

const EMPTY_FILTERS: SessionFilters = { track: '', car: '', carClass: '', type: '', period: 'all' }

export const PERIOD_DAYS: Record<Period, number | null> = {
  all: null,
  '7d': 7,
  '30d': 30,
  '90d': 90,
  '365d': 365
}

export const PERIOD_LABEL: Record<Period, string> = {
  all: 'Sempre',
  '7d': 'Ultimi 7 giorni',
  '30d': 'Ultimi 30 giorni',
  '90d': 'Ultimi 3 mesi',
  '365d': "Ultimo anno"
}

export const useUi = create<UiState>((set) => ({
  sessionFilters: EMPTY_FILTERS,
  sessionSort: { key: 'date', dir: 'desc' },
  driverQuery: '',
  driverSort: { key: 'sessions', dir: 'desc' },
  setDriverQuery: (q) => set({ driverQuery: q }),
  setDriverSort: (key) =>
    set((s) => ({
      driverSort:
        s.driverSort.key === key
          ? { key, dir: s.driverSort.dir === 'asc' ? 'desc' : 'asc' }
          : { key, dir: key === 'name' || key === 'gap' ? 'asc' : 'desc' }
    })),
  setSessionFilters: (patch) => set((s) => ({ sessionFilters: { ...s.sessionFilters, ...patch } })),
  resetSessionFilters: () => set({ sessionFilters: EMPTY_FILTERS }),
  setSessionSort: (key) =>
    set((s) => ({
      sessionSort:
        s.sessionSort.key === key
          ? { key, dir: s.sessionSort.dir === 'asc' ? 'desc' : 'asc' }
          : { key, dir: key === 'date' ? 'desc' : 'asc' }
    }))
}))
