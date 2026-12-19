import { readdir, readFile, stat } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { ResultFileInfo } from '@shared/api'

/** I file dei risultati sono XML; i BatchTemplate*.ini e il resto vengono ignorati. */
export function isResultFileName(name: string): boolean {
  return /\.xml$/i.test(name) && !/^BatchTemplate/i.test(name)
}

/** Elenca i file XML della cartella. Accesso in sola lettura. */
export async function listResultFiles(folder: string): Promise<ResultFileInfo[]> {
  const entries = await readdir(folder, { withFileTypes: true })
  const files = entries.filter((e) => e.isFile() && isResultFileName(e.name))
  const infos = await Promise.all(
    files.map(async (e) => {
      try {
        const s = await stat(join(folder, e.name))
        return { name: e.name, mtimeMs: s.mtimeMs, size: s.size }
      } catch {
        return null
      }
    })
  )
  return infos
    .filter((i): i is ResultFileInfo => i !== null)
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** Legge un file come testo UTF-8. Accetta solo un nome file semplice dentro la cartella. */
export async function readResultFile(folder: string, name: string): Promise<string> {
  if (typeof name !== 'string' || basename(name) !== name || !isResultFileName(name)) {
    throw new Error(`Nome file non valido: ${String(name)}`)
  }
  const text = await readFile(join(folder, name), 'utf8')
  // Rimuove l'eventuale BOM.
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}
