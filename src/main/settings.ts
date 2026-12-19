import { app } from 'electron'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { DEFAULT_RESULTS_FOLDER, type AppSettings } from '@shared/api'
import { log } from './logger'

const DEFAULTS: AppSettings = {
  resultsFolder: DEFAULT_RESULTS_FOLDER,
  playerName: ''
}

let cache: AppSettings | null = null

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

function sanitize(input: unknown): AppSettings {
  const out: AppSettings = { ...DEFAULTS }
  if (input && typeof input === 'object') {
    const rec = input as Record<string, unknown>
    if (typeof rec.resultsFolder === 'string' && rec.resultsFolder.trim()) {
      out.resultsFolder = rec.resultsFolder.trim()
    }
    if (typeof rec.playerName === 'string') out.playerName = rec.playerName.trim()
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
  log('info', `Impostazioni salvate: cartella="${next.resultsFolder}" pilota="${next.playerName || '(auto)'}"`)
  return next
}
