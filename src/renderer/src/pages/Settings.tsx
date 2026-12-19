import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Eye } from 'lucide-react'
import { useData } from '../store/data'
import { sessionTitle } from '../lib/stats'
import { sessionPath } from '../lib/routes'
import { fmtDate, fmtTime, plural } from '../lib/format'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { Button } from '../components/Button'

export default function Settings() {
  const settings = useData((s) => s.settings)
  const ignored = useData((s) => s.ignored)
  const fileCount = useData((s) => s.fileCount)
  const mine = useData((s) => s.mine)
  const hidden = useData((s) => s.hidden)
  const setSessionHidden = useData((s) => s.setSessionHidden)
  const loadMs = useData((s) => s.loadMs)
  const loadedAt = useData((s) => s.loadedAt)
  const refreshing = useData((s) => s.refreshing)
  const detected = useData((s) => s.detectedPlayer)
  const load = useData((s) => s.load)
  const updateSettings = useData((s) => s.updateSettings)
  const [name, setName] = useState(settings?.playerName ?? '')
  const [saved, setSaved] = useState(false)
  const [showIgnored, setShowIgnored] = useState(false)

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

  const nameChanged = name.trim() !== (settings?.playerName ?? '')

  return (
    <Page title="Impostazioni">
      <div className="flex max-w-[720px] flex-col gap-12">
        <Section title="Cartella dei risultati">
          <p className="text-[13px] text-muted">L'app legge i file XML senza modificarli. I file nuovi si caricano da soli quando LMU li salva.</p>
          <div className="mt-3 break-all rounded-lg bg-ink-900 px-3 py-2.5 text-[13px]">{settings?.resultsFolder ?? '…'}</div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => void pick()}>
              Scegli cartella
            </Button>
            <Button spin={refreshing} disabled={refreshing} onClick={() => void load({ silent: true, fresh: true })}>
              {refreshing ? 'Rilettura…' : 'Rileggi tutti i file'}
            </Button>
          </div>
          {loadedAt && (
            <p className="mt-3 text-[13px] text-faint">
              {plural(fileCount, 'file letto', 'file letti')}, {plural(mine.length, 'sessione', 'sessioni')} con i tuoi giri. Ultimo
              caricamento alle {fmtTime(loadedAt)}, in {Math.round(loadMs)} ms.
            </p>
          )}
        </Section>

        <Section title="Pilota">
          <p className="text-[13px] text-muted">
            Le statistiche mostrano solo i giri di questo pilota.{' '}
            {detected ? `Riconosciuto in automatico: ${detected}.` : 'Nessun pilota riconosciuto in automatico.'}
          </p>
          <div className="mt-3 flex items-center gap-2">
            <label className="w-80">
              <span className="sr-only">Nome come appare nei risultati</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={detected ? `Automatico (${detected})` : 'Automatico'}
                className="h-8 w-full rounded-lg bg-ink-850 px-3 text-[13px] text-fg outline-none placeholder:text-faint hover:bg-ink-800 focus-visible:bg-ink-800"
              />
            </label>
            <Button onClick={() => void saveName()} disabled={!nameChanged}>
              {saved ? 'Salvato' : 'Salva'}
            </Button>
          </div>
          <p className="mt-2 text-[13px] text-faint">Scrivi il nome come appare nei risultati, o lascia vuoto per il riconoscimento automatico.</p>
        </Section>

        <Section title="Sessioni nascoste">
          {hidden.length === 0 ? (
            <p className="text-[13px] text-muted">
              Nessuna. Per togliere una sessione da elenchi, record e statistiche, aprila e scegli Nascondi: il file resta nella cartella.
            </p>
          ) : (
            <>
              <p className="text-[13px] text-muted">
                {plural(hidden.length, 'sessione non conta', 'sessioni non contano')} nei record e nelle statistiche. I file sono ancora nella cartella.
              </p>
              <div className="-mx-3 mt-3">
                <table className="sheet">
                  <tbody>
                    {[...hidden].reverse().map((m) => (
                      <tr key={m.id}>
                        <td className="text-muted">{fmtDate(m.date)}</td>
                        <td className="max-w-[320px] truncate">
                          <Link to={sessionPath(m.id)} className="hover:underline">
                            {sessionTitle(m)}
                          </Link>
                          <span className="ml-2 text-faint">{m.car}</span>
                        </td>
                        <td className="text-right">
                          <Button icon={Eye} onClick={() => void setSessionHidden(m.id, false)}>
                            Ripristina
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Section>

        <Section title="File ignorati">
          {ignored.length === 0 ? (
            <p className="text-[13px] text-muted">Tutti i file della cartella sono stati letti.</p>
          ) : (
            <>
              <p className="text-[13px] text-muted">
                {plural(ignored.length, 'file non contiene', 'file non contengono')} dati utilizzabili: vuoti, troncati, senza giri o senza il tuo
                pilota.{' '}
                <button type="button" className="link" onClick={() => setShowIgnored((v) => !v)}>
                  {showIgnored ? 'Nascondi elenco' : 'Mostra elenco'}
                </button>
              </p>
              {showIgnored && (
                <div className="-mx-3 mt-3">
                  <table className="sheet">
                    <thead>
                      <tr>
                        <th className="text-left">File</th>
                        <th className="text-left">Motivo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ignored.map((f) => (
                        <tr key={f.fileName}>
                          <td className="num text-[12px]">{f.fileName}</td>
                          <td className="text-muted">{f.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </Section>
      </div>
    </Page>
  )
}
