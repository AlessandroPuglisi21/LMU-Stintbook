import { app } from 'electron'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { MAX_TITLE_LENGTH, type AppSettings } from '@shared/api'
import { log } from './logger'
import { findResultsFolder } from './locate'

const DEFAULTS: AppSettings = {
  resultsFolder: '',
  autoUpdate: true,
  hiddenSessions: [],
  sessionTitles: {},
  welcomeDone: false
}

/** Nome semplice di un file dei risultati (niente percorsi). */
const isResultName = (v: unknown): v is string => typeof v === 'string' && v.length <= 200 && /^[^\\/:*?"<>|]+\.xml$/i.test(v)
const MAX_ENTRIES = 5000

let cache: AppSettings | null = null

function settingsPath(): string {
  return join(app.getPath('userData'), 'settings.json')
}

/** Impostazioni di quando l'app si chiamava "LMU Lap Tracker" (altra cartella dei dati). */
function legacySettingsPath(): string {
  return join(app.getPath('appData'), 'LMU Lap Tracker', 'settings.json')
}

function sanitize(input: unknown): AppSettings {
  const out: AppSettings = { ...DEFAULTS, hiddenSessions: [], sessionTitles: {} }
  if (input && typeof input === 'object') {
    const rec = input as Record<string, unknown>
    if (typeof rec.resultsFolder === 'string' && rec.resultsFolder.trim()) {
      out.resultsFolder = rec.resultsFolder.trim()
    }
    if (typeof rec.autoUpdate === 'boolean') out.autoUpdate = rec.autoUpdate
    // Impostazioni salvate prima che esistesse il benvenuto: l'app era già in uso, non si mostra.
    out.welcomeDone = typeof rec.welcomeDone === 'boolean' ? rec.welcomeDone : true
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

let loading: Promise<AppSettings> | null = null

export function getSettings(): Promise<AppSettings> {
  // Se la cartella non c'è (ancora), a ogni richiesta la si cerca di nuovo.
  if (cache && cache.resultsFolder && existsSync(cache.resultsFolder)) return Promise.resolve(cache)
  loading ??= loadSettings().finally(() => (loading = null))
  return loading
}

async function loadSettings(): Promise<AppSettings> {
  let settings: AppSettings
  try {
    settings = sanitize(JSON.parse(await readFile(settingsPath(), 'utf8')))
  } catch {
    settings = { ...DEFAULTS }
    // Prima volta col nuovo nome: si riprendono titoli, sessioni nascoste e cartella dalla versione precedente.
    if (!existsSync(settingsPath()) && existsSync(legacySettingsPath())) {
      try {
        const legacy = sanitize(JSON.parse(await readFile(legacySettingsPath(), 'utf8')))
        cache = legacy
        log('info', 'Impostazioni riprese da "LMU Lap Tracker"')
        return setSettings(legacy).then(() => loadSettings())
      } catch {
        // file vecchio illeggibile: si parte dai valori predefiniti
      }
    }
  }
  // Primo avvio, o cartella salvata che non esiste più: la si cerca da sola tramite Steam.
  if (!settings.resultsFolder || !existsSync(settings.resultsFolder)) {
    const found = await findResultsFolder()
    if (found && found !== settings.resultsFolder) {
      cache = settings
      return setSettings({ resultsFolder: found })
    }
  }
  cache = settings
  return settings
}

export async function setSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  // Con la cache già piena non si rifà la ricerca della cartella (eviterebbe un giro infinito).
  const current = cache ?? (await getSettings())
  const next = sanitize({ ...current, ...patch })
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(settingsPath(), JSON.stringify(next, null, 2), 'utf8')
  cache = next
  log(
    'info',
    `Impostazioni salvate: cartella="${next.resultsFolder}" nascoste=${next.hiddenSessions.length} titoli=${Object.keys(next.sessionTitles).length} aggiornamenti=${next.autoUpdate ? 'sì' : 'no'} benvenuto=${next.welcomeDone ? 'visto' : 'da mostrare'}`
  )
  return next
}
