/**
 * Caricamento dei file tramite window.lmu, con cache per nome + data di modifica + dimensione:
 * in memoria durante la sessione e su IndexedDB tra un avvio e l'altro.
 */
import type { ResultFileInfo } from '@shared/api'
import { parseResultFile, type XDocument } from './parser'
import { clearPersistentCache, PARSER_VERSION, readCache, writeCache } from './cache'
import type { IgnoredFile, ParseResult, Session } from './types'

interface CacheEntry {
  mtimeMs: number
  size: number
  result: ParseResult
}

const cache = new Map<string, CacheEntry>()
let seeded = false

/** Al primo caricamento riempie la cache in memoria con quella salvata su disco. */
async function seedFromDisk(): Promise<void> {
  if (seeded) return
  seeded = true
  for (const [name, e] of await readCache()) cache.set(name, { mtimeMs: e.mtimeMs, size: e.size, result: e.result })
}

const domParser = new DOMParser()
const parseXml = (text: string): XDocument => domParser.parseFromString(text, 'application/xml')

export interface LoadResult {
  sessions: Session[]
  ignored: IgnoredFile[]
  fileCount: number
  parsedNow: number
  ms: number
}

const BATCH = 8

/** Cede il controllo al browser, così l'indicatore di caricamento resta animato. */
const yieldToUi = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

async function loadOne(file: ResultFileInfo): Promise<{ result: ParseResult; fresh: boolean }> {
  const hit = cache.get(file.name)
  if (hit && hit.mtimeMs === file.mtimeMs && hit.size === file.size) return { result: hit.result, fresh: false }
  let result: ParseResult
  try {
    const text = await window.lmu.readResultFile(file.name)
    result = parseResultFile(file.name, text, parseXml, file.mtimeMs)
  } catch (err) {
    result = { ok: false, reason: `Impossibile leggere il file: ${(err as Error).message}` }
  }
  cache.set(file.name, { mtimeMs: file.mtimeMs, size: file.size, result })
  return { result, fresh: true }
}

export async function loadAllSessions(onProgress?: (done: number, total: number) => void): Promise<LoadResult> {
  const t0 = performance.now()
  const [files] = await Promise.all([window.lmu.listResultFiles(), seedFromDisk()])
  const names = new Set(files.map((f) => f.name))
  let removed = 0
  for (const k of cache.keys()) {
    if (!names.has(k)) {
      cache.delete(k)
      removed++
    }
  }

  const sessions: Session[] = []
  const ignored: IgnoredFile[] = []
  let parsedNow = 0
  for (let i = 0; i < files.length; i += BATCH) {
    const chunk = files.slice(i, i + BATCH)
    const results = await Promise.all(chunk.map(loadOne))
    results.forEach(({ result, fresh }, j) => {
      if (fresh) parsedNow++
      if (result.ok) sessions.push(result.session)
      else ignored.push({ fileName: chunk[j].name, reason: result.reason })
    })
    onProgress?.(Math.min(i + BATCH, files.length), files.length)
    await yieldToUi()
  }
  if (parsedNow > 0 || removed > 0) {
    // In background: non rallenta la visualizzazione.
    void writeCache(
      [...cache.entries()].map(([name, e]) => ({ name, mtimeMs: e.mtimeMs, size: e.size, version: PARSER_VERSION, result: e.result }))
    )
  }
  return { sessions, ignored, fileCount: files.length, parsedNow, ms: performance.now() - t0 }
}

/** Svuota entrambe le cache: il prossimo caricamento rilegge tutti i file. */
export async function clearCache(): Promise<void> {
  cache.clear()
  await clearPersistentCache()
}
