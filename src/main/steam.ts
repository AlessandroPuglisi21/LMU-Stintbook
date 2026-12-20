/**
 * DLC di LMU posseduti, dalla configurazione locale di Steam. Tutto in sola lettura, niente rete.
 *
 * Tutti i circuiti sono installati anche senza DLC (un solo depot), quindi l'installazione non basta.
 * Steam tiene in userdata/<account>/config/localconfig.vdf, nel blocco "apptickets", una voce per
 * ogni app o DLC posseduto per cui ha ottenuto un biglietto: se ne leggono SOLO i numeri (app id),
 * mai i valori, e si tengono solo quelli di LMU. L'account è il LastOwner del manifest di LMU.
 */
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, parse, sep } from 'node:path'
import { LMU_APP_ID, LMU_DLC_APP_IDS, type OwnedDlc } from '@shared/api'
import { log } from './logger'

const STEAM_ID64_BASE = 76561197960265728n
const MAX_FILE = 32 * 1024 * 1024

/** Cartella steamapps che contiene la cartella dei risultati (…\steamapps\common\Le Mans Ultimate\…). */
function steamappsOf(folder: string): string | null {
  const parts = folder.split(/[\\/]+/)
  for (let i = parts.length - 1; i > 0; i--) {
    if (parts[i].toLowerCase() === 'steamapps') return parts.slice(0, i + 1).join(sep)
  }
  return null
}

/** Valore di una chiave di primo livello in un file .acf/.vdf testuale. */
function vdfValue(text: string, key: string): string | null {
  const m = text.match(new RegExp(`"${key}"\\s+"([^"]*)"`, 'i'))
  return m ? m[1].replace(/\\\\/g, '\\') : null
}

async function readSmall(path: string): Promise<string | null> {
  try {
    const buf = await readFile(path)
    return buf.length > MAX_FILE ? null : buf.toString('utf8')
  } catch {
    return null
  }
}

export async function readOwnedDlc(resultsFolder: string): Promise<OwnedDlc> {
  const unknown: OwnedDlc = { detected: false, owned: [] }
  try {
    const steamapps = steamappsOf(resultsFolder)
    if (!steamapps) return unknown
    const manifest = await readSmall(join(steamapps, `appmanifest_${LMU_APP_ID}.acf`))
    if (!manifest) return unknown
    const owner = vdfValue(manifest, 'LastOwner')
    if (!owner || !/^\d{17}$/.test(owner)) return unknown
    const account = (BigInt(owner) - STEAM_ID64_BASE).toString()

    // Cartella di Steam: quella del client che ha installato il gioco, poi la libreria stessa, poi quella predefinita.
    const launcher = vdfValue(manifest, 'LauncherPath')
    const roots = [launcher ? dirname(launcher) : null, dirname(steamapps), join(parse(steamapps).root, 'Program Files (x86)', 'Steam'), 'C:\\Program Files (x86)\\Steam']
    const config = roots
      .filter((r): r is string => !!r)
      .map((r) => join(r, 'userdata', account, 'config', 'localconfig.vdf'))
      .find((p) => existsSync(p))
    if (!config) return unknown
    const text = await readSmall(config)
    if (!text) return unknown

    const block = text.match(/"apptickets"\s*\{([^{}]*)\}/i)?.[1]
    if (!block) return unknown
    const ids = new Set([...block.matchAll(/^\s*"(\d+)"/gm)].map((m) => Number(m[1])))
    // Senza il biglietto del gioco stesso le informazioni non sono affidabili.
    if (!ids.has(LMU_APP_ID)) return unknown
    const owned = LMU_DLC_APP_IDS.filter((id) => ids.has(id))
    log('info', `DLC di LMU posseduti secondo Steam: ${owned.length} (${owned.join(', ') || 'nessuno'})`)
    return { detected: true, owned }
  } catch (err) {
    log('warn', `DLC non rilevati: ${(err as Error).message}`)
    return unknown
  }
}
