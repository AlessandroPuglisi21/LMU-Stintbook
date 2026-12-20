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

/** App id di Steam di LMU e dei suoi DLC (pacchetti e pass), per riconoscere quelli posseduti. */
export const LMU_APP_ID = 2399420
export const LMU_DLC_APP_IDS: readonly number[] = [
  2973290, 3151390, 3260810, 3260820, 3511300, 2997280, // 2024 Pack 1-5 e 2024 Season Pass
  3954000, 3954010, 3954020, 3948300, // ELMS Pack 1-3 e ELMS Season Pass
  4694190, 4694200, 4694210, 4906890 // US Track Pack 1-3 e US Track Pass
]

export interface OwnedDlc {
  /** false se Steam non si trova o non ha informazioni su LMU: lo stato dei DLC resta sconosciuto. */
  detected: boolean
  /** App id dei DLC di LMU posseduti (solo quelli dell'elenco LMU_DLC_APP_IDS). */
  owned: number[]
}

export interface LmuApi {
  listResultFiles(): Promise<ResultFileInfo[]>
  readResultFile(name: string): Promise<string>
  getSettings(): Promise<AppSettings>
  setSettings(patch: Partial<AppSettings>): Promise<AppSettings>
  pickFolder(): Promise<string | null>
  /** Registra un callback per i cambiamenti nella cartella. Ritorna la funzione per annullarlo. */
  onFolderChanged(cb: (event: FolderChangeEvent) => void): () => void
  /** DLC di LMU posseduti, letti in sola lettura dalla configurazione locale di Steam. */
  getOwnedDlc(): Promise<OwnedDlc>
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
  getOwnedDlc: 'lmu:get-owned-dlc',
  log: 'lmu:log'
} as const

export const DEFAULT_RESULTS_FOLDER =
  'D:\\SteamLibrary\\steamapps\\common\\Le Mans Ultimate\\UserData\\Log\\Results'
