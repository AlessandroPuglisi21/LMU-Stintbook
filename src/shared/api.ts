/** Tipi condivisi tra main, preload e renderer. */

export interface ResultFileInfo {
  name: string
  mtimeMs: number
  size: number
}

export interface AppSettings {
  /** Cartella dei risultati di LMU (sola lettura). */
  resultsFolder: string
  /** Nome del pilota da analizzare. Vuoto = rilevamento automatico. */
  playerName: string
  /** Sessioni (nome del file) nascoste nell'app: i file restano nella cartella, intatti. */
  hiddenSessions: string[]
  /** Titoli dati alle sessioni, per nome del file. */
  sessionTitles: Record<string, string>
}

/** Lunghezza massima del titolo di una sessione. */
export const MAX_TITLE_LENGTH = 80

export interface FolderChangeEvent {
  /** Nomi dei file .xml aggiunti dall'ultimo elenco noto al main. */
  added: string[]
}

export type LogLevel = 'info' | 'warn' | 'error'

export interface LmuApi {
  listResultFiles(): Promise<ResultFileInfo[]>
  readResultFile(name: string): Promise<string>
  getSettings(): Promise<AppSettings>
  setSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  pickFolder(): Promise<string | null>
  /** Registra un callback per i cambiamenti nella cartella. Ritorna la funzione per annullarlo. */
  onFolderChanged(cb: (event: FolderChangeEvent) => void): () => void
  /** Scrive una riga nel log del processo main. */
  log(level: LogLevel, message: string): void
}

export const IPC = {
  listResultFiles: 'lmu:list-result-files',
  readResultFile: 'lmu:read-result-file',
  getSettings: 'lmu:get-settings',
  setSettings: 'lmu:set-settings',
  pickFolder: 'lmu:pick-folder',
  folderChanged: 'lmu:folder-changed',
  log: 'lmu:log'
} as const

export const DEFAULT_RESULTS_FOLDER =
  'D:\\SteamLibrary\\steamapps\\common\\Le Mans Ultimate\\UserData\\Log\\Results'
