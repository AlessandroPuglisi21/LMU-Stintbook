import { useEffect, useState } from 'react'
import { Check, FileWarning, FolderOpen, RefreshCw, UserRound } from 'lucide-react'
import { useData } from '../store/data'
import { fmtTime, plural } from '../lib/format'
import { Page } from '../components/Page'
import { Card } from '../components/Card'
import { Button } from '../components/Button'
import { EmptyState } from '../components/EmptyState'

export default function Settings() {
  const settings = useData((s) => s.settings)
  const ignored = useData((s) => s.ignored)
  const fileCount = useData((s) => s.fileCount)
  const mine = useData((s) => s.mine)
  const loadMs = useData((s) => s.loadMs)
  const loadedAt = useData((s) => s.loadedAt)
  const refreshing = useData((s) => s.refreshing)
  const detected = useData((s) => s.detectedPlayer)
  const load = useData((s) => s.load)
  const updateSettings = useData((s) => s.updateSettings)
  const [name, setName] = useState(settings?.playerName ?? '')
  const [saved, setSaved] = useState(false)

  useEffect(() => setName(settings?.playerName ?? ''), [settings?.playerName])

  const pick = async (): Promise<void> => {
    const folder = await window.lmu.pickFolder()
    if (folder) await updateSettings({ resultsFolder: folder })
  }

  const saveName = async (): Promise<void> => {
    await updateSettings({ playerName: name.trim() })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <Page title="Impostazioni">
      <Card title="Cartella dei risultati" hint="L'app legge i file XML in sola lettura: non modifica né cancella niente.">
        <div className="num break-all rounded-lg border border-ink-700 bg-ink-850 px-3 py-2.5 text-[13px] text-fg/90">
          {settings?.resultsFolder ?? '…'}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button icon={FolderOpen} variant="primary" onClick={() => void pick()}>
            Scegli cartella
          </Button>
          <Button icon={RefreshCw} spin={refreshing} disabled={refreshing} onClick={() => void load({ silent: true, fresh: true })}>
            Ricarica dati
          </Button>
          {loadedAt && (
            <span className="label ml-2">
              {plural(fileCount, 'file letto', 'file letti')}, {plural(mine.length, 'sessione', 'sessioni')} con i tuoi giri. Ultimo
              caricamento alle {fmtTime(loadedAt)} in {Math.round(loadMs)} ms.
            </span>
          )}
        </div>
        <p className="label mt-3">I file nuovi vengono caricati da soli quando LMU li salva nella cartella.</p>
      </Card>

      <Card title="Pilota" hint="Le statistiche mostrano solo i giri di questo pilota.">
        <div className="flex items-end gap-2">
          <label className="flex w-80 flex-col gap-1">
            <span className="label">Nome come appare nei risultati</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={detected ? `Automatico: ${detected}` : 'Automatico'}
              className="h-9 rounded-lg border border-ink-700 bg-ink-850 px-3 text-[13px] text-fg outline-none placeholder:text-faint focus-visible:border-accent"
            />
          </label>
          <Button icon={saved ? Check : UserRound} onClick={() => void saveName()} disabled={name.trim() === (settings?.playerName ?? '')}>
            {saved ? 'Salvato' : 'Salva nome'}
          </Button>
        </div>
        <p className="label mt-2">
          Lascia vuoto per il rilevamento automatico{detected ? ` (ora: ${detected})` : ''}: il pilota con isPlayer nelle sessioni offline.
        </p>
      </Card>

      <Card title="File ignorati" hint="File senza dati utilizzabili: vuoti, troncati, senza giri o senza il tuo pilota." bodyClassName="px-2 pb-2 pt-3">
        {ignored.length === 0 ? (
          <EmptyState icon={Check} title="Nessun file ignorato" compact />
        ) : (
          <table className="w-full text-[13px]">
            <thead className="text-[12px] text-muted">
              <tr className="border-b border-ink-700">
                <th className="px-3 py-2 text-left font-normal">File</th>
                <th className="px-3 py-2 text-left font-normal">Motivo</th>
              </tr>
            </thead>
            <tbody>
              {ignored.map((f) => (
                <tr key={f.fileName} className="border-b border-ink-700/40 last:border-0">
                  <td className="num px-3 py-2 text-[12px] text-fg/85">
                    <span className="inline-flex items-center gap-2">
                      <FileWarning size={13} className="text-faint" />
                      {f.fileName}
                    </span>
                  </td>
                  <td className="px-3 py-2 text-muted">{f.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </Page>
  )
}
