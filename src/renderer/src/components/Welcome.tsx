import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Check, FolderOpen } from 'lucide-react'
import { useData } from '../store/data'
import { useUi } from '../store/ui'
import { trackSummaries } from '../lib/stats'
import { plural } from '../lib/format'
import { Button } from './Button'
import { TrackMap } from './TrackMap'
import { useTourSteps } from './Tour'
import logoUrl from '../assets/logo.png'

/**
 * Primo avvio vero: dove l'app ha trovato i risultati, chi ha riconosciuto e, se si vuole, il tour guidato.
 * Copre tutta la finestra finché non si preme "Inizia".
 */
export function Welcome() {
  const settings = useData((s) => s.settings)
  const mine = useData((s) => s.mine)
  const fileCount = useData((s) => s.fileCount)
  const player = useData((s) => s.detectedPlayer)
  const updateSettings = useData((s) => s.updateSettings)
  const setTourStep = useUi((s) => s.setTourStep)
  const [tour, setTour] = useState(true)
  const tourSteps = useTourSteps().length
  const [busy, setBusy] = useState(false)

  const top = useMemo(() => trackSummaries(mine)[0] ?? null, [mine])
  const firstName = player?.split(' ')[0]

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

  const start = async (): Promise<void> => {
    setBusy(true)
    await window.lmu.setSettings({ welcomeDone: true }).then((s) => useData.setState({ settings: s }))
    if (tour) setTourStep(0)
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950 px-10 py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: 'radial-gradient(50% 60% at 78% 30%, rgb(207 227 255 / 0.07), transparent 70%)' }}
      />
      <div className="relative grid w-full max-w-[1100px] grid-cols-[minmax(0,1fr)_400px] items-center gap-16">
        <div className="min-w-0">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="flex items-center gap-3">
            <img src={logoUrl} alt="" className="h-11 w-11" />
            <span className="display text-[20px] font-bold">LMU Stintbook</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08 }}
            className="display mt-8 text-[46px] font-bold leading-[1.05]"
          >
            {firstName ? `Ciao ${firstName}, è tutto pronto` : 'Ciao, è tutto pronto'}
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
            className="mt-4 max-w-[560px] text-[16px] leading-relaxed text-muted"
          >
            L'app legge i risultati che Le Mans Ultimate salva alla fine di ogni sessione e li trasforma in tempi, record e progressi. I file non vengono mai
            modificati.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
            className="surface mt-8 max-w-[600px] p-5"
          >
            <div className="text-[13px] text-faint">Risultati trovati in</div>
            <div className="mt-1.5 break-all text-[14px] text-fg/90">{settings?.resultsFolder}</div>
            <div className="mt-4 flex items-end justify-between gap-4">
              <div className="text-[14px] text-muted">
                {mine.length > 0 ? (
                  <>
                    <div>
                      <span className="num text-fg">{plural(mine.length, 'sessione', 'sessioni')}</span> con i tuoi giri su {plural(fileCount, 'file', 'file')}
                    </div>
                    {player && (
                      <div className="mt-0.5">
                        Pilota riconosciuto: <span className="text-fg">{player}</span>
                      </div>
                    )}
                  </>
                ) : (
                  'Ancora nessuna sessione con giri tuoi: finisci una sessione in LMU e comparirà da sola.'
                )}
              </div>
              <Button icon={FolderOpen} disabled={busy} onClick={() => void pick()} className="shrink-0">
                Cambia cartella
              </Button>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.26 }}
            className="mt-8 flex flex-col items-start gap-5"
          >
            <button type="button" role="checkbox" aria-checked={tour} onClick={() => setTour((t) => !t)} className="group flex items-center gap-3 text-left text-[14px]">
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md transition-colors ${tour ? 'bg-fg text-ink-950' : 'bg-white/[0.06] ring-1 ring-inset ring-white/15 group-hover:bg-white/[0.1]'}`}
              >
                {tour && <Check size={14} strokeWidth={3} />}
              </span>
              <span>
                Mostrami come funziona <span className="text-faint">({tourSteps} passaggi, un paio di minuti)</span>
              </span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void start()}
              className="display h-12 rounded-xl bg-fg px-8 text-[17px] font-semibold text-ink-950 transition-colors hover:bg-white disabled:opacity-60"
            >
              {tour ? 'Inizia il tour' : 'Inizia'}
            </button>
          </motion.div>
        </div>

        <div className="grid place-items-center">
          {top ? (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.3 }} className="text-center">
              <TrackMap venue={top.venue} course={top.track} length={top.sessions[0].session.trackLength} size={380} weight={4} glow="var(--color-glow)" />
              <div className="mt-6 text-[13px] text-faint">La pista che hai guidato di più</div>
              <div className="display mt-1 text-[20px] font-semibold">{top.track}</div>
              <div className="num mt-0.5 text-[13px] text-muted">{plural(top.laps, 'giro', 'giri')}</div>
            </motion.div>
          ) : (
            <img src={logoUrl} alt="" className="h-48 w-48 opacity-80" />
          )}
        </div>
      </div>
    </motion.div>
  )
}
