import { create } from 'zustand'
import type { AppSettings, OwnedDlc, UpdateStatus } from '@shared/api'
import { clearCache, loadAllSessions } from '../lib/loader'
import { buildCombos, buildMySessions, identifyPlayer, type ComboRecords, type MySession } from '../lib/stats'
import type { IgnoredFile, Session } from '../lib/types'
import { SESSION_TYPE_LABEL } from '../lib/format'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export interface Toast {
  id: number
  title: string
  detail?: string
  to?: string
}

interface DataState {
  status: LoadStatus
  error: string | null
  refreshing: boolean
  progress: { done: number; total: number }
  settings: AppSettings | null
  sessions: Session[]
  ignored: IgnoredFile[]
  playerName: string | null
  detectedPlayer: string | null
  /** Le mie sessioni visibili: tutto il resto dell'app (statistiche, record, piloti) usa queste. */
  mine: MySession[]
  /** Sessioni nascoste dall'utente (i file restano nella cartella). */
  hidden: MySession[]
  /** Tutte le mie sessioni, nascoste comprese, per aprirne il dettaglio. */
  byId: Map<string, MySession>
  combos: Map<string, ComboRecords>
  fileCount: number
  loadedAt: number | null
  loadMs: number
  toast: Toast | null
  /** DLC di LMU posseduti secondo Steam; null finché non è stato letto. */
  dlc: OwnedDlc | null
  /** Stato dell'aggiornamento automatico. */
  update: UpdateStatus | null

  init(): Promise<void>
  load(opts?: { silent?: boolean; announceNew?: boolean; fresh?: boolean }): Promise<void>
  updateSettings(patch: Partial<AppSettings>): Promise<void>
  /** Titolo di una sessione; vuoto o null lo toglie. */
  setSessionTitle(id: string, title: string | null): Promise<void>
  setSessionHidden(id: string, hidden: boolean): Promise<void>
  showToast(t: Omit<Toast, 'id'>): void
  dismissToast(): void
}

/** Applica titoli e sessioni nascoste alle mie sessioni (senza rileggere i file). */
function applyNotes(all: MySession[], settings: AppSettings) {
  const hiddenIds = new Set(settings.hiddenSessions)
  const withTitles = all.map((m) => {
    const title = settings.sessionTitles[m.id] ?? null
    return m.title === title ? m : { ...m, title }
  })
  const mine = withTitles.filter((m) => !hiddenIds.has(m.id))
  return {
    mine,
    hidden: withTitles.filter((m) => hiddenIds.has(m.id)),
    byId: new Map(withTitles.map((m) => [m.id, m])),
    combos: buildCombos(mine)
  }
}

let toastSeq = 0
let unsubscribe: (() => void) | null = null
let initStarted = false

export const useData = create<DataState>((set, get) => ({
  status: 'idle',
  error: null,
  refreshing: false,
  progress: { done: 0, total: 0 },
  settings: null,
  sessions: [],
  ignored: [],
  playerName: null,
  detectedPlayer: null,
  mine: [],
  hidden: [],
  byId: new Map(),
  combos: new Map(),
  fileCount: 0,
  loadedAt: null,
  loadMs: 0,
  toast: null,
  dlc: null,
  update: null,

  async init() {
    if (initStarted) return
    initStarted = true
    const settings = await window.lmu.getSettings()
    set({ settings })
    unsubscribe?.()
    unsubscribe = window.lmu.onFolderChanged(() => {
      void get().load({ silent: true, announceNew: true })
    })
    window.lmu.onUpdateStatus((update) => set({ update }))
    void window.lmu.getUpdateStatus().then((update) => set({ update }))
    // I DLC si leggono una volta sola, senza bloccare il caricamento delle sessioni.
    window.lmu
      .getOwnedDlc()
      .then((dlc) => set({ dlc }))
      .catch(() => set({ dlc: { detected: false, owned: [] } }))
    await get().load()
  },

  async load(opts = {}) {
    if (get().refreshing) return
    const silent = opts.silent ?? get().status === 'ready'
    if (opts.fresh) await clearCache()
    set(silent ? { refreshing: true } : { status: 'loading', refreshing: true, error: null, progress: { done: 0, total: 0 } })
    const before = new Set(get().mine.map((m) => m.id))
    try {
      const settings = await window.lmu.getSettings()
      set({ settings })
      const res = await loadAllSessions((done, total) => {
        if (!silent) set({ progress: { done, total } })
      })
      const detected = identifyPlayer(res.sessions)
      const player = detected
      const { mine, ignored } = player
        ? buildMySessions(res.sessions, player)
        : { mine: [], ignored: [] as IgnoredFile[] }
      const allIgnored = [...res.ignored, ...ignored].sort((a, b) => a.fileName.localeCompare(b.fileName))
      set({
        status: 'ready',
        refreshing: false,
        settings,
        sessions: res.sessions,
        ignored: allIgnored,
        playerName: player,
        detectedPlayer: detected,
        ...applyNotes(mine, settings),
        fileCount: res.fileCount,
        loadedAt: Date.now(),
        loadMs: res.ms
      })
      window.lmu.log(
        'info',
        `Dati caricati: ${res.fileCount} file, ${res.sessions.length} sessioni lette, ${mine.length} con giri di ${player ?? '?'} (${get().hidden.length} nascoste), ${allIgnored.length} ignorati, ${res.parsedNow} analizzati ora, ${res.ms.toFixed(0)} ms`
      )
      if (opts.announceNew) {
        const added = get().mine.filter((m) => !before.has(m.id))
        if (added.length > 0) {
          const last = added[added.length - 1]
          get().showToast({
            title: added.length === 1 ? 'Nuova sessione caricata' : `${added.length} nuove sessioni caricate`,
            detail: `${SESSION_TYPE_LABEL[last.type]}: ${last.track}`,
            to: `/sessioni/${encodeURIComponent(last.id)}`
          })
        }
      }
    } catch (err) {
      const message = (err as Error).message
      window.lmu.log('error', `Caricamento fallito: ${message}`)
      if (silent && get().status === 'ready') {
        set({ refreshing: false })
        get().showToast({ title: 'Aggiornamento non riuscito', detail: message })
      } else {
        set({ status: 'error', refreshing: false, error: message })
      }
    }
  },

  async updateSettings(patch) {
    const settings = await window.lmu.setSettings(patch)
    set({ settings })
    await get().load({ silent: get().status === 'ready', fresh: patch.resultsFolder !== undefined })
  },

  async setSessionTitle(id, title) {
    const current = get().settings ?? (await window.lmu.getSettings())
    const titles = { ...current.sessionTitles }
    const t = title?.replace(/\s+/g, ' ').trim()
    if (t) titles[id] = t
    else delete titles[id]
    const settings = await window.lmu.setSettings({ sessionTitles: titles })
    set({ settings, ...applyNotes([...get().byId.values()], settings) })
  },

  async setSessionHidden(id, hidden) {
    const current = get().settings ?? (await window.lmu.getSettings())
    const ids = new Set(current.hiddenSessions)
    if (hidden) ids.add(id)
    else ids.delete(id)
    const settings = await window.lmu.setSettings({ hiddenSessions: [...ids] })
    set({ settings, ...applyNotes([...get().byId.values()], settings) })
  },

  showToast(t) {
    const id = ++toastSeq
    set({ toast: { ...t, id } })
    setTimeout(() => {
      if (get().toast?.id === id) set({ toast: null })
    }, 6000)
  },

  dismissToast() {
    set({ toast: null })
  }
}))
