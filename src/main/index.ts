import { app, BrowserWindow, Menu, dialog, ipcMain, screen, shell } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { IPC, type AppSettings, type LogLevel, type UpdateStatus } from '@shared/api'
import { getSettings, setSettings } from './settings'
import { listResultFiles, readResultFile } from './results'
import { FolderWatcher } from './watcher'
import { readOwnedDlc } from './steam'
import { checkForUpdates, configureUpdates, getUpdateStatus, installUpdate } from './updater'
import { log, logPath } from './logger'

const BACKGROUND = '#0F131A'
let mainWindow: BrowserWindow | null = null

const watcher = new FolderWatcher((event) => {
  mainWindow?.webContents.send(IPC.folderChanged, event)
})

function sendUpdateStatus(status: UpdateStatus): void {
  mainWindow?.webContents.send(IPC.updateStatus, status)
}

function iconPath(): string | undefined {
  const candidates = app.isPackaged
    ? [join(process.resourcesPath, 'icon.png')]
    : [join(app.getAppPath(), 'build', 'icon.png')]
  return candidates.find((p) => existsSync(p))
}

/**
 * Dimensione iniziale: alta l'88% dello spazio utile dello schermo, larga in proporzione (al massimo 1,6 volte
 * l'altezza, così sugli schermi ultrawide non diventa una striscia), mai sotto 1400×900 se ci sta.
 */
function initialSize(): { width: number; height: number } {
  const { width: sw, height: sh } = screen.getPrimaryDisplay().workAreaSize
  const height = Math.min(sh, Math.max(900, Math.round(sh * 0.88)))
  const width = Math.min(sw, Math.max(1400, Math.round(Math.min(sw * 0.88, height * 1.6))))
  return { width, height }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    ...initialSize(),
    minWidth: 1100,
    minHeight: 700,
    title: 'LMU Stintbook',
    backgroundColor: BACKGROUND,
    show: false,
    autoHideMenuBar: true,
    icon: iconPath(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => {
    mainWindow = null
  })

  // Nessuna navigazione né finestre esterne: i link http si aprono nel browser.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })
  // Consentiti solo i cambi di hash (HashRouter) sulla stessa pagina.
  const withoutHash = (u: string): string => u.split('#')[0]
  mainWindow.webContents.on('will-navigate', (e, url) => {
    const current = mainWindow?.webContents.getURL() ?? ''
    if (withoutHash(url) !== withoutHash(current)) e.preventDefault()
  })

  if (!app.isPackaged && process.env['ELECTRON_RENDERER_URL']) {
    void mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpc(): void {
  ipcMain.handle(IPC.listResultFiles, async () => {
    const { resultsFolder } = await getSettings()
    // La cartella può essere stata trovata ora (primo avvio o nuovo tentativo): la si osserva.
    if (resultsFolder && resultsFolder !== watcher.current) await watcher.start(resultsFolder)
    if (!resultsFolder) throw new Error('Cartella dei risultati non trovata')
    const files = await listResultFiles(resultsFolder)
    log('info', `Elenco file: ${files.length} XML in "${resultsFolder}"`)
    return files
  })

  ipcMain.handle(IPC.readResultFile, async (_e, name: string) => {
    const { resultsFolder } = await getSettings()
    return readResultFile(resultsFolder, name)
  })

  ipcMain.handle(IPC.getSettings, () => getSettings())

  ipcMain.handle(IPC.setSettings, async (_e, patch: Partial<AppSettings>) => {
    const before = await getSettings()
    const next = await setSettings(patch)
    if (next.resultsFolder !== before.resultsFolder) await watcher.start(next.resultsFolder)
    if (next.autoUpdate !== before.autoUpdate) configureUpdates(next.autoUpdate, sendUpdateStatus)
    return next
  })

  ipcMain.handle(IPC.pickFolder, async () => {
    const { resultsFolder } = await getSettings()
    const opts: Electron.OpenDialogOptions = {
      title: 'Scegli la cartella dei risultati di LMU',
      defaultPath: existsSync(resultsFolder) ? resultsFolder : undefined,
      properties: ['openDirectory']
    }
    const res = mainWindow
      ? await dialog.showOpenDialog(mainWindow, opts)
      : await dialog.showOpenDialog(opts)
    return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0]
  })

  ipcMain.handle(IPC.getOwnedDlc, async () => {
    const { resultsFolder } = await getSettings()
    return readOwnedDlc(resultsFolder)
  })

  ipcMain.handle(IPC.getUpdateStatus, () => getUpdateStatus())
  ipcMain.handle(IPC.checkForUpdates, () => checkForUpdates())
  ipcMain.on(IPC.installUpdate, () => installUpdate())

  ipcMain.on(IPC.log, (_e, level: LogLevel, message: string) => {
    const lvl: LogLevel = level === 'warn' || level === 'error' ? level : 'info'
    log(lvl, `[renderer] ${String(message).slice(0, 2000)}`)
  })
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    app.setAppUserModelId('com.lmustintbook.app')
    Menu.setApplicationMenu(null)
    log('info', `Avvio LMU Stintbook ${app.getVersion()} (Electron ${process.versions.electron}), log: ${logPath()}`)
    registerIpc()
    createWindow()
    const { resultsFolder } = await getSettings()
    log('info', `Cartella risultati: "${resultsFolder}" ${resultsFolder && existsSync(resultsFolder) ? '(trovata)' : '(NON trovata)'}`)
    if (resultsFolder) await watcher.start(resultsFolder)
    configureUpdates((await getSettings()).autoUpdate, sendUpdateStatus)
  })

  app.on('window-all-closed', () => {
    watcher.stop()
    app.quit()
  })
}
