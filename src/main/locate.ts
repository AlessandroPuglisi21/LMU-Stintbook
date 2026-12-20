/**
 * Trova da solo la cartella dei risultati di LMU, al primo avvio o se quella salvata non esiste più.
 * Tutto locale e in sola lettura: registro di Windows (cartella di Steam), librerie di Steam, percorsi comuni.
 */
import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { LMU_APP_ID } from '@shared/api'
import { log } from './logger'

const RESULTS_SUBPATH = ['UserData', 'Log', 'Results']

/** Valore di una chiave del registro con reg.exe (nessun modulo nativo); null se manca. */
function regValue(key: string, name: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('reg', ['query', key, '/v', name], { windowsHide: true, timeout: 4000 }, (err, stdout) => {
      if (err) return resolve(null)
      const m = stdout.match(new RegExp(`${name}\\s+REG_\\w+\\s+(.+)`, 'i'))
      resolve(m ? m[1].trim() : null)
    })
  })
}

/** Percorsi delle librerie in steamapps/libraryfolders.vdf. */
async function libraryPaths(steamRoot: string): Promise<string[]> {
  try {
    const text = await readFile(join(steamRoot, 'steamapps', 'libraryfolders.vdf'), 'utf8')
    return [...text.matchAll(/"path"\s+"([^"]+)"/gi)].map((m) => m[1].replace(/\\\\/g, '\\'))
  } catch {
    return []
  }
}

/** Cartella del gioco in una libreria, dal manifest di Steam (installdir); null se LMU non c'è. */
async function gameIn(library: string): Promise<string | null> {
  const manifest = join(library, 'steamapps', `appmanifest_${LMU_APP_ID}.acf`)
  if (!existsSync(manifest)) return null
  let dir = 'Le Mans Ultimate'
  try {
    const m = (await readFile(manifest, 'utf8')).match(/"installdir"\s+"([^"]+)"/i)
    if (m && !/[\\/]|\.\./.test(m[1])) dir = m[1]
  } catch {
    // si usa il nome predefinito
  }
  const game = join(library, 'steamapps', 'common', dir)
  return existsSync(game) ? game : null
}

export async function findResultsFolder(): Promise<string | null> {
  // Solo per provare la schermata "cartella non trovata" in sviluppo.
  if (process.env.LMU_SKIP_DETECT) return null
  const roots = new Set<string>()
  const fromRegistry = [
    await regValue('HKCU\\Software\\Valve\\Steam', 'SteamPath'),
    await regValue('HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam', 'InstallPath'),
    await regValue('HKLM\\SOFTWARE\\Valve\\Steam', 'InstallPath')
  ]
  for (const r of fromRegistry) if (r) roots.add(r.replace(/\//g, '\\'))
  for (const env of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles]) if (env) roots.add(join(env, 'Steam'))

  const libraries = new Set<string>()
  for (const root of roots) {
    if (!existsSync(root)) continue
    libraries.add(root)
    for (const p of await libraryPaths(root)) libraries.add(p)
  }
  // Librerie con i nomi più comuni su ogni disco, se Steam non le elenca.
  for (const letter of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
    const drive = `${letter}:\\`
    if (!existsSync(drive)) continue
    for (const sub of ['SteamLibrary', 'Steam', join('Games', 'Steam'), join('Games', 'SteamLibrary'), join('Giochi', 'SteamLibrary')]) {
      libraries.add(join(drive, sub))
    }
  }

  let gameWithoutResults: string | null = null
  for (const lib of libraries) {
    const game = await gameIn(lib)
    if (!game) continue
    const results = join(game, ...RESULTS_SUBPATH)
    if (existsSync(results)) {
      log('info', `Cartella dei risultati trovata: ${results}`)
      return results
    }
    gameWithoutResults ??= results
  }
  // Gioco installato ma ancora nessuna sessione: la cartella comparirà alla prima sessione.
  if (gameWithoutResults) log('info', `LMU trovato, ma senza risultati: ${gameWithoutResults}`)
  else log('warn', 'Cartella dei risultati non trovata: LMU non risulta installato con Steam')
  return gameWithoutResults
}
