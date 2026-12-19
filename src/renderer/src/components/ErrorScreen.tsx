import { useNavigate } from 'react-router'
import { useData } from '../store/data'
import { Button } from './Button'

export function ErrorScreen() {
  const error = useData((s) => s.error)
  const folder = useData((s) => s.settings?.resultsFolder)
  const load = useData((s) => s.load)
  const navigate = useNavigate()
  return (
    <div className="grid h-full place-items-center px-8">
      <div className="max-w-lg">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em]">Non trovo la cartella dei risultati</h1>
        <p className="mt-2 text-[14px] text-muted">
          Controlla che il percorso esista e che LMU abbia già salvato almeno una sessione.
        </p>
        {folder && <p className="mt-4 break-all rounded-lg bg-ink-900 px-3 py-2.5 text-[13px] text-fg/85">{folder}</p>}
        {error && <p className="mt-2 break-all text-[12px] text-faint">{error}</p>}
        <div className="mt-6 flex gap-2">
          <Button variant="primary" onClick={() => navigate('/impostazioni')}>
            Cambia cartella
          </Button>
          <Button onClick={() => void load()}>Riprova</Button>
        </div>
      </div>
    </div>
  )
}
