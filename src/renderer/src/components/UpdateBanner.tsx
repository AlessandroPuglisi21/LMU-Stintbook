import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Download } from 'lucide-react'
import { useData } from '../store/data'
import { Button } from './Button'

/** Avviso in basso a destra quando una versione nuova è scaricata e pronta da installare. */
export function UpdateBanner() {
  const update = useData((s) => s.update)
  const [later, setLater] = useState<string | null>(null)
  const show = update?.state === 'ready' && later !== update.version
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          className="surface fixed bottom-6 right-6 z-50 flex w-[360px] gap-3 p-4 shadow-2xl"
          role="status"
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-best/15 text-best">
            <Download size={17} />
          </span>
          <div className="min-w-0">
            <div className="text-[14px] font-semibold">Versione {update.version} pronta</div>
            <p className="mt-0.5 text-[13px] text-muted">Si installa alla chiusura dell'app, oppure subito con un riavvio.</p>
            <div className="mt-3 flex gap-2">
              <Button variant="primary" onClick={() => window.lmu.installUpdate()}>
                Riavvia e aggiorna
              </Button>
              <Button onClick={() => setLater(update.version ?? null)}>Più tardi</Button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
