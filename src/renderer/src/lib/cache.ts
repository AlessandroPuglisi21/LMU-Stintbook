/**
 * Cache persistente dei file già analizzati (IndexedDB del renderer).
 * Chiave: nome del file; valida solo se mtime, dimensione e versione del parser coincidono.
 * Qualsiasi errore fa ripiegare sulla lettura normale: la cache non è mai indispensabile.
 */
import type { ParseResult } from './types'

/** Da incrementare quando cambia il parser o il modello dati, per invalidare la cache. */
export const PARSER_VERSION = 1

const DB_NAME = 'lmu-lap-tracker'
const STORE = 'parsed-results'

export interface CachedResult {
  name: string
  mtimeMs: number
  size: number
  version: number
  result: ParseResult
}

let dbPromise: Promise<IDBDatabase | null> | null = null

function openDb(): Promise<IDBDatabase | null> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'name' })
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
      req.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
  return dbPromise
}

export async function readCache(): Promise<Map<string, CachedResult>> {
  const db = await openDb()
  if (!db) return new Map()
  return new Promise((resolve) => {
    try {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
      req.onsuccess = () => {
        const rows = (req.result as CachedResult[]).filter((r) => r.version === PARSER_VERSION)
        resolve(new Map(rows.map((r) => [r.name, r])))
      }
      req.onerror = () => resolve(new Map())
    } catch {
      resolve(new Map())
    }
  })
}

/** Sostituisce il contenuto della cache con le voci correnti (così i file rimossi spariscono). */
export async function writeCache(entries: CachedResult[]): Promise<void> {
  const db = await openDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE, 'readwrite')
      const store = tx.objectStore(STORE)
      store.clear()
      for (const e of entries) store.put(e)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
      tx.onabort = () => resolve()
    } catch {
      resolve()
    }
  })
}

export async function clearPersistentCache(): Promise<void> {
  await writeCache([])
}
