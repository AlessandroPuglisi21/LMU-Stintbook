import { app } from 'electron'
import { appendFileSync, mkdirSync, statSync, renameSync } from 'node:fs'
import { join } from 'node:path'
import type { LogLevel } from '@shared/api'

let logFile: string | null = null

function ensureLogFile(): string {
  if (logFile) return logFile
  const dir = join(app.getPath('userData'), 'logs')
  mkdirSync(dir, { recursive: true })
  logFile = join(dir, 'main.log')
  try {
    // Ruota il log quando supera 1 MB.
    if (statSync(logFile).size > 1024 * 1024) renameSync(logFile, join(dir, 'main.old.log'))
  } catch {
    // il file non esiste ancora
  }
  return logFile
}

export function log(level: LogLevel, message: string): void {
  const line = `${new Date().toISOString()} [${level.toUpperCase()}] ${message}`
  if (level === 'error') console.error(line)
  else console.log(line)
  try {
    appendFileSync(ensureLogFile(), line + '\n', 'utf8')
  } catch {
    // il log non deve mai bloccare l'app
  }
}

export function logPath(): string {
  return ensureLogFile()
}
