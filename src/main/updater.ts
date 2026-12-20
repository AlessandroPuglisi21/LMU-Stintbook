/**
 * Aggiornamento automatico con electron-updater dalle release di GitHub.
 * Funziona solo nell'app installata (installer NSIS: c'è resources/app-update.yml), mai in sviluppo
 * o nella cartella win-unpacked. Si può spegnere dalle impostazioni. Contatta solo GitHub e non invia dati.
 */
import { app } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import electronUpdater from 'electron-updater'
import type { UpdateStatus } from '@shared/api'
import { log } from './logger'

const { autoUpdater } = electronUpdater
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000

let status: UpdateStatus = { state: 'off', current: app.getVersion() }
let notify: (s: UpdateStatus) => void = () => {}
let timer: NodeJS.Timeout | null = null
let wired = false

function set(next: Partial<UpdateStatus>): void {
  status = { ...status, ...next, current: app.getVersion() }
  notify(status)
}

/** true nell'app installata con l'installer (unico caso in cui ci si può aggiornare). */
export function updatesSupported(): boolean {
  return app.isPackaged && existsSync(join(process.resourcesPath, 'app-update.yml'))
}

export function getUpdateStatus(): UpdateStatus {
  return status
}

function wire(): void {
  if (wired) return
  wired = true
  autoUpdater.autoDownload = true
  autoUpdater.autoInstallOnAppQuit = true
  // Solo la prima riga: gli errori HTTP includono intestazioni e cookie che nel log non servono.
  const line = (m: unknown): string => `[aggiornamenti] ${String(m).split('\n')[0].slice(0, 300)}`
  autoUpdater.logger = {
    info: (m: unknown) => log('info', line(m)),
    warn: (m: unknown) => log('warn', line(m)),
    error: (m: unknown) => log('error', line(m)),
    debug: () => {}
  }
  autoUpdater.on('checking-for-update', () => set({ state: 'checking', error: undefined }))
  autoUpdater.on('update-not-available', () => set({ state: 'none', checkedAt: Date.now() }))
  autoUpdater.on('update-available', (info) => set({ state: 'downloading', version: info.version, percent: 0 }))
  autoUpdater.on('download-progress', (p) => set({ state: 'downloading', percent: Math.round(p.percent) }))
  autoUpdater.on('update-downloaded', (info) => set({ state: 'ready', version: info.version, checkedAt: Date.now() }))
  autoUpdater.on('error', (err) => set({ state: 'error', error: err.message.split('\n')[0].slice(0, 200), checkedAt: Date.now() }))
}

export async function checkForUpdates(): Promise<UpdateStatus> {
  if (!updatesSupported()) return status
  wire()
  try {
    await autoUpdater.checkForUpdates()
  } catch (err) {
    set({ state: 'error', error: (err as Error).message.split('\n')[0].slice(0, 200) })
  }
  return status
}

/** Avvia o ferma i controlli periodici secondo l'impostazione. */
export function configureUpdates(enabled: boolean, onStatus: (s: UpdateStatus) => void): void {
  notify = onStatus
  if (timer) clearInterval(timer)
  timer = null
  if (!updatesSupported()) {
    set({ state: 'unsupported' })
    return
  }
  if (!enabled) {
    set({ state: 'off' })
    return
  }
  set({ state: 'idle' })
  setTimeout(() => void checkForUpdates(), 8000)
  timer = setInterval(() => void checkForUpdates(), CHECK_EVERY_MS)
}

/** Chiude l'app e installa l'aggiornamento già scaricato. */
export function installUpdate(): void {
  if (status.state === 'ready') autoUpdater.quitAndInstall(true, true)
}
