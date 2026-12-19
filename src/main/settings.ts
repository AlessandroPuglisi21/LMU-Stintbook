import { app } from 'electron'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { DEFAULT_RESULTS_FOLDER, MAX_TITLE_LENGTH, type AppSettings } from '@shared/api'
import { log } from './logger'

const DEFAULTS: AppSettings = {
  resultsFolder: DEFAULT_RESULTS_FOLDER,
  playerName: '',
  hiddenSessions: [],
  sessionTitles: {}
}

/** Nome semplice di un file dei risultati (niente percorsi). */
const isResultName = (v: unknown): v is string => typeof v === 'string' && v.length <= 200 && /^[^\\/:*?"<>|]+\.xml$/i.test(v)
const MAX_ENTRIES = 5000

let cache: AppSettings | null = null

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

function sanitize(input: unknown): AppSettings {
  const out: AppSettings = { ...DEFAULTS, hiddenSessions: [], sessionTitles: {} }
  if (input && typeof input === 'object') {
    const rec = input as Record<string, unknown>
    if (typeof rec.resultsFolder === 'string' && rec.resultsFolder.trim()) {
      out.resultsFolder = rec.resultsFolder.trim()
    }
    if (typeof rec.playerName === 'string') out.playerName = rec.playerName.trim()
    if (Array.isArray(rec.hiddenSessions)) {
      out.hiddenSessions = [...new Set(rec.hiddenSessions.filter(isResultName))].slice(0, MAX_ENTRIES)
    }
    if (rec.sessionTitles && typeof rec.sessionTitles === 'object' && !Array.isArray(rec.sessionTitles)) {
      const titles: Record<string, string> = {}
      for (const [k, v] of Object.entries(rec.sessionTitles as Record<string, unknown>).slice(0, MAX_ENTRIES)) {
        if (!isResultName(k) || typeof v !== 'string') continue
        const t = v.replace(/\s+/g, ' ').trim().slice(0, MAX_TITLE_LENGTH)
        if (t) titles[k] = t
      }
      out.sessionTitles = titles
    }
  }
  return out
}

export async function getSettings(): Promise<AppSettings> {
  if (cache) return cache
  try {
    const raw = await readFile(settingsPath(), 'utf8')
    cache = sanitize(JSON.parse(raw))
  } catch {
    cache = { ...DEFAULTS }
  }
  return cache
}

export async function setSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings()
  const next = sanitize({ ...current, ...patch })
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(settingsPath(), JSON.stringify(next, null, 2), 'utf8')
  cache = next
  log(
    'info',
    `Impostazioni salvate: cartella="${next.resultsFolder}" pilota="${next.playerName || '(auto)'}" nascoste=${next.hiddenSessions.length} titoli=${Object.keys(next.sessionTitles).length}`
  )
  return next
}
