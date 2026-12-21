import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SessionType } from '../lib/types'
import type { ViewContext } from '../lib/context'

export type Period = 'all' | '7d' | '30d' | '90d' | '365d'

/** Filtri propri dell'elenco sessioni; classe, auto e pista vengono dal contesto globale. */
export interface SessionFilters {
  type: SessionType | ''
  period: Period
}

export type SessionSortKey = 'date' | 'type' | 'track' | 'car' | 'carClass' | 'laps' | 'pos' | 'best' | 'delta'

export type DriverSortKey = 'name' | 'sessions' | 'races' | 'laps' | 'gap' | 'last'

interface UiState {
  /** Classe → auto → pista: cosa sto guardando, in tutte le pagine. */
  ctx: ViewContext
  setCtx(patch: Partial<ViewContext>): void
  clearCtx(): void
  paletteOpen: boolean
  setPaletteOpen(open: boolean): void
  /** Passo del tour guidato in corso; null se il tour è chiuso. Non si salva. */
  tourStep: number | null
  setTourStep(step: number | null): void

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

const EMPTY_CTX: ViewContext = { carClass: null, car: null, track: null }
const EMPTY_FILTERS: SessionFilters = { type: '', period: 'all' }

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
  '365d': 'Ultimo anno'
}

const toggle = <K extends string>(cur: { key: K; dir: 'asc' | 'desc' }, key: K, ascFirst: (k: K) => boolean): { key: K; dir: 'asc' | 'desc' } =>
  cur.key === key ? { key, dir: cur.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: ascFirst(key) ? 'asc' : 'desc' }

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      ctx: EMPTY_CTX,
      setCtx: (patch) => set((s) => ({ ctx: { ...s.ctx, ...patch } })),
      clearCtx: () => set({ ctx: EMPTY_CTX }),
      paletteOpen: false,
      setPaletteOpen: (open) => set({ paletteOpen: open }),
      tourStep: null,
      setTourStep: (step) => set({ tourStep: step }),

      sessionFilters: EMPTY_FILTERS,
      sessionSort: { key: 'date', dir: 'desc' },
      setSessionFilters: (patch) => set((s) => ({ sessionFilters: { ...s.sessionFilters, ...patch } })),
      resetSessionFilters: () => set({ sessionFilters: EMPTY_FILTERS }),
      setSessionSort: (key) => set((s) => ({ sessionSort: toggle(s.sessionSort, key, (k) => k !== 'date') })),
      driverQuery: '',
      driverSort: { key: 'sessions', dir: 'desc' },
      setDriverQuery: (q) => set({ driverQuery: q }),
      setDriverSort: (key) => set((s) => ({ driverSort: toggle(s.driverSort, key, (k) => k === 'name' || k === 'gap') }))
    }),
    {
      name: 'lmu-ui',
      version: 1,
      partialize: (s) => ({ ctx: s.ctx, sessionSort: s.sessionSort, driverSort: s.driverSort })
    }
  )
)
