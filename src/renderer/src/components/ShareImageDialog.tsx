import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Copy, Download, Loader2, X } from 'lucide-react'
import { useData } from '../store/data'
import { Button } from './Button'

interface Props {
  open: boolean
  onClose: () => void
  /** Crea l'immagine (PNG). */
  render: () => Promise<Blob>
  /** Nome proposto per il file, senza estensione. */
  fileName: string
}

/** Anteprima dell'immagine da condividere, con Copia e Salva. */
export function ShareImageDialog({ open, onClose, render, fileName }: Props) {
  const showToast = useData((s) => s.showToast)
  const [png, setPng] = useState<{ bytes: Uint8Array; url: string } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!open) return
    let url = ''
    let cancelled = false
    setPng(null)
    setError(null)
    render()
      .then(async (blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPng({ bytes: new Uint8Array(await blob.arrayBuffer()), url })
      })
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
    // render cambia a ogni render del genitore: l'immagine si rifà solo all'apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const copy = async (): Promise<void> => {
    if (!png) return
    setBusy(true)
    try {
      await window.lmu.copyImage(png.bytes)
      showToast({ title: 'Immagine copiata', detail: 'Incollala dove vuoi con Ctrl+V.' })
    } catch (e) {
      showToast({ title: 'Copia non riuscita', detail: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  const save = async (): Promise<void> => {
    if (!png) return
    setBusy(true)
    try {
      const path = await window.lmu.saveImage(png.bytes, fileName)
      if (path) showToast({ title: 'Immagine salvata', detail: path })
    } catch (e) {
      showToast({ title: 'Salvataggio non riuscito', detail: e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '') : String(e) })
    } finally {
      setBusy(false)
    }
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-8 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Immagine della classifica"
            className="flex max-h-full w-full max-w-[760px] flex-col gap-4 rounded-2xl bg-ink-900 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
            initial={{ scale: 0.97, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.97, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <div className="flex items-center justify-between gap-4">
              <h2 className="display text-[19px] font-bold">Immagine della classifica</h2>
              <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-ink-800 hover:text-fg" aria-label="Chiudi">
                <X size={16} />
              </button>
            </div>
            <div className="min-h-[240px] overflow-auto rounded-xl bg-ink-950">
              {png ? (
                <img src={png.url} alt="Anteprima della classifica" className="block w-full" />
              ) : error ? (
                <div className="grid h-[240px] place-items-center px-6 text-center text-[14px] text-muted">Non è stato possibile creare l'immagine: {error}</div>
              ) : (
                <div className="grid h-[240px] place-items-center text-muted">
                  <Loader2 size={20} className="animate-spin" />
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] text-faint">Copiala e incollala su Discord, WhatsApp o dove vuoi, oppure salvala come file.</span>
              <div className="flex shrink-0 gap-2">
                <Button icon={Download} onClick={() => void save()} disabled={!png || busy}>
                  Salva PNG
                </Button>
                <Button icon={Copy} variant="primary" onClick={() => void copy()} disabled={!png || busy}>
                  Copia immagine
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
