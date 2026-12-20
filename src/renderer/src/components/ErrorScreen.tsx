import { useState } from 'react'
import { FolderOpen, RefreshCw } from 'lucide-react'
import { useData } from '../store/data'
import { Button } from './Button'

const STEPS = [
  'Apri Steam e vai nella Libreria.',
  'Fai clic destro su Le Mans Ultimate, poi Gestisci e Sfoglia i file locali.',
  'Nella cartella del gioco che si apre, entra in UserData, poi Log, poi Results.',
  'Torna qui, premi "Scegli la cartella" e seleziona proprio la cartella Results.'
]

/**
 * Cartella dei risultati non trovata (primo avvio senza Steam rilevato, o cartella spostata):
 * spiega come trovarla e permette di sceglierla subito.
 */
export function ErrorScreen() {
  const error = useData((s) => s.error)
  const folder = useData((s) => s.settings?.resultsFolder)
  const load = useData((s) => s.load)
  const updateSettings = useData((s) => s.updateSettings)
  const [busy, setBusy] = useState(false)

  const pick = async (): Promise<void> => {
    const chosen = await window.lmu.pickFolder()
    if (!chosen) return
    setBusy(true)
    try {
      await updateSettings({ resultsFolder: chosen })
    } finally {
      setBusy(false)
    }
  }

  const missingResults = !!folder && /[\\/]results$/i.test(folder)

  return (
    <div className="grid h-full place-items-center px-8 py-10">
      <div className="max-w-[620px]">
        <h1 className="display text-[30px] font-bold leading-tight">{folder ? 'Non trovo la cartella dei risultati' : 'Dove sono i risultati di LMU?'}</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-muted">
          L'app legge i file che Le Mans Ultimate salva alla fine di ogni sessione, senza modificarli.{' '}
          {folder
            ? missingResults
              ? 'Il percorso qui sotto non esiste: forse il gioco è stato spostato, oppure non hai ancora finito nessuna sessione (la cartella Results compare dopo la prima).'
              : 'Il percorso qui sotto non esiste più.'
            : 'Non sono riuscito a trovarli da solo: di solito succede se Steam è installato in una cartella insolita.'}
        </p>
        {folder && <p className="mt-4 break-all rounded-lg bg-ink-900 px-3 py-2.5 text-[13px] text-fg/85">{folder}</p>}

        <h2 className="mt-8 text-[15px] font-semibold">Come trovare la cartella</h2>
        <ol className="mt-3 flex flex-col gap-2.5">
          {STEPS.map((s, i) => (
            <li key={i} className="flex gap-3 text-[14px] leading-relaxed">
              <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/[0.07] text-[12px] font-semibold text-fg">{i + 1}</span>
              <span className="text-fg/90">{s}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[13px] text-faint">
          Di solito il percorso è simile a C:\Program Files (x86)\Steam\steamapps\common\Le Mans Ultimate\UserData\Log\Results, oppure alla stessa cartella in
          un'altra libreria di Steam (per esempio D:\SteamLibrary\…).
        </p>

        <div className="mt-7 flex gap-2">
          <Button variant="primary" icon={FolderOpen} disabled={busy} onClick={() => void pick()}>
            Scegli la cartella
          </Button>
          <Button icon={RefreshCw} onClick={() => void load()}>
            Cerca di nuovo
          </Button>
        </div>
        {error && <p className="mt-4 break-all text-[12px] text-faint">Dettaglio: {error.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')}</p>}
      </div>
    </div>
  )
}
