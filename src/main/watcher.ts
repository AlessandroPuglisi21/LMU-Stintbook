import { watch, type FSWatcher } from 'node:fs'
import { readdir } from 'node:fs/promises'
import type { FolderChangeEvent } from '@shared/api'
import { isResultFileName } from './results'
import { log } from './logger'

const DEBOUNCE_MS = 2000

/**
 * Osserva la cartella dei risultati con fs.watch e notifica (con debounce)
 * quando cambia qualcosa. Il gioco scrive i file a pezzi, da qui il debounce lungo.
 */
export class FolderWatcher {
  private watcher: FSWatcher | null = null
  private timer: NodeJS.Timeout | null = null
  private known = new Set<string>()
  private folder = ''

  constructor(private readonly onChange: (event: FolderChangeEvent) => void) {}

  /** Cartella osservata adesso ('' se nessuna). */
  get current(): string {
    return this.folder
  }

  async start(folder: string): Promise<void> {
    this.stop()
    this.folder = folder
    this.known = new Set(await this.snapshot())
    try {
      this.watcher = watch(folder, { persistent: false }, (_event, filename) => {
        if (filename && !isResultFileName(filename.toString())) return
        this.schedule()
      })
      this.watcher.on('error', (err) => {
        log('warn', `Watch interrotto su "${folder}": ${err.message}`)
        this.stop()
      })
      log('info', `Watch attivo su "${folder}" (${this.known.size} file)`)
    } catch (err) {
      log('warn', `Impossibile osservare "${folder}": ${(err as Error).message}`)
    }
  }

  stop(): void {
    this.watcher?.close()
    this.watcher = null
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }

  private schedule(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.flush(), DEBOUNCE_MS)
  }

  private async snapshot(): Promise<string[]> {
    try {
      const names = await readdir(this.folder)
      return names.filter(isResultFileName)
    } catch {
      return []
    }
  }

  private async flush(): Promise<void> {
    this.timer = null
    const current = await this.snapshot()
    const added = current.filter((n) => !this.known.has(n))
    this.known = new Set(current)
    log('info', `Cartella cambiata: ${added.length} file nuovi${added.length ? ` (${added.join(', ')})` : ''}`)
    this.onChange({ added })
  }
}
