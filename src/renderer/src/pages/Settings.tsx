import { useState } from 'react'
import { Link } from 'react-router'
import { Eye } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { useTourSteps } from '../components/Tour'
import { sessionTitle } from '../lib/stats'
import { sessionPath } from '../lib/routes'
import { fmtDate, fmtTime, plural } from '../lib/format'
import { Page } from '../components/Page'
import { Section } from '../components/Section'
import { Button } from '../components/Button'
import type { UpdateStatus } from '@shared/api'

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
  const [showIgnored, setShowIgnored] = useState(false)
  const tourSteps = useTourSteps().length

  const pick = async (): Promise<void> => {
    const folder = await window.lmu.pickFolder()
    if (folder) await updateSettings({ resultsFolder: folder })
  }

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
            {detected
              ? `Le statistiche mostrano i giri di ${detected}, riconosciuto in automatico: è il nome che compare come giocatore nel maggior numero di sessioni.`
              : 'Nessun pilota riconosciuto: nella cartella non ci sono ancora sessioni con giri tuoi.'}
          </p>
        </Section>
        <Section title="Tour guidato">
          <p className="text-[13px] text-muted">Un giro veloce tra le parti principali dell'app, in {tourSteps} passaggi.</p>
          <div className="mt-3">
            <Button onClick={() => useUi.getState().setTourStep(0)}>Rivedi il tour</Button>
          </div>
        </Section>
        <UpdatesSection />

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

function updateText(u: UpdateStatus | null): string {
  if (!u) return '…'
  switch (u.state) {
    case 'unsupported':
      return "Gli aggiornamenti automatici funzionano nell'app installata con l'installer: questa copia va aggiornata a mano."
    case 'off':
      return 'Aggiornamenti automatici spenti.'
    case 'idle':
      return 'Il primo controllo parte pochi secondi dopo l\'avvio.'
    case 'checking':
      return 'Controllo in corso…'
    case 'none':
      return `Hai la versione più recente${u.checkedAt ? ` (controllo alle ${fmtTime(u.checkedAt)})` : ''}.`
    case 'downloading':
      return `Scaricamento della versione ${u.version ?? ''}: ${u.percent ?? 0}%.`
    case 'ready':
      return `La versione ${u.version ?? ''} è pronta: si installa alla chiusura dell'app.`
    case 'error':
      return `Controllo non riuscito${u.error ? `: ${u.error}` : ''}. Si riprova più tardi.`
  }
}

function UpdatesSection() {
  const update = useData((s) => s.update)
  const settings = useData((s) => s.settings)
  const updateSettings = useData((s) => s.updateSettings)
  const enabled = settings?.autoUpdate ?? true
  const supported = update?.state !== 'unsupported'
  return (
    <Section title="Aggiornamenti">
      <p className="text-[13px] text-muted">
        Versione {update?.current ?? '…'}. Con gli aggiornamenti automatici l'app chiede a GitHub se c'è una versione nuova, la scarica in background e la
        installa alla chiusura. Non invia nessun dato.
      </p>
      <p className="mt-3 rounded-lg bg-ink-900 px-3 py-2.5 text-[13px]">{updateText(update)}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {supported && (
          <Button onClick={() => void updateSettings({ autoUpdate: !enabled })}>{enabled ? 'Spegni gli aggiornamenti automatici' : 'Accendi gli aggiornamenti automatici'}</Button>
        )}
        {supported && enabled && (
          <Button disabled={update?.state === 'checking' || update?.state === 'downloading'} onClick={() => void window.lmu.checkForUpdates()}>
            Controlla ora
          </Button>
        )}
        {update?.state === 'ready' && (
          <Button variant="primary" onClick={() => window.lmu.installUpdate()}>
            Riavvia e aggiorna
          </Button>
        )}
      </div>
    </Section>
  )
}
