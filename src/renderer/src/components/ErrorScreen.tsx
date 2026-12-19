import { FolderOpen, RefreshCw, TriangleAlert } from 'lucide-react'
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
      <div className="card max-w-lg p-6">
        <div className="mb-3 flex items-center gap-2 text-danger">
          <TriangleAlert size={18} />
          <span className="text-[15px] font-semibold">Non riesco a leggere la cartella dei risultati</span>
        </div>
        <p className="text-[13px] leading-5 text-muted">
          Controlla che il percorso esista e che LMU abbia già salvato almeno una sessione.
        </p>
        {folder && <p className="num mt-3 break-all rounded-lg bg-ink-850 p-3 text-[12px] text-fg/85">{folder}</p>}
        {error && <p className="mt-2 break-all text-[12px] text-faint">{error}</p>}
        <div className="mt-5 flex gap-2">
          <Button icon={FolderOpen} variant="primary" onClick={() => navigate('/impostazioni')}>
            Cambia cartella
          </Button>
          <Button icon={RefreshCw} onClick={() => void load()}>
            Riprova
          </Button>
        </div>
      </div>
    </div>
  )
}
