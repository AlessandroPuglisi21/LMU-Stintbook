import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useUi } from '../store/ui'
import { Button } from './Button'

interface TourStep {
  /** Valore di data-tour dell'elemento da mettere in luce. */
  target: string
  title: string
  text: string
}

export const TOUR_STEPS: TourStep[] = [
  {
    target: 'last-session',
    title: 'La tua ultima sessione',
    text: 'Ogni sessione che finisci in LMU compare qui da sola. Cliccala per vedere giri, settori, passo e classifica.'
  },
  {
    target: 'nav',
    title: 'Le sezioni',
    text: 'Sessioni le elenca tutte. Garage e Piste raccolgono i record per auto e per circuito. In Piloti trovi chi hai incontrato online, con il confronto dei tempi.'
  },
  {
    target: 'context',
    title: 'Cosa stai guardando',
    text: "Scegli una classe, un'auto o una pista: il filtro vale in tutte le sezioni finché non lo azzeri."
  },
  {
    target: 'search',
    title: 'Ricerca rapida',
    text: "Scrivi il nome di una pista, di un'auto o di un pilota per arrivarci subito. Da qualsiasi pagina si apre anche con Ctrl+K."
  },
  {
    target: 'refresh',
    title: 'Sempre aggiornata',
    text: "Quando LMU salva una sessione nuova l'app la carica da sola. Con questo pulsante rileggi subito la cartella."
  },
  {
    target: 'settings',
    title: 'Impostazioni',
    text: 'Qui cambi la cartella dei risultati, ripristini le sessioni nascoste e gestisci gli aggiornamenti. Da qui puoi anche rivedere questo tour.'
  }
]

const PAD = 8
const GAP = 14
const CARD_W = 360
const EDGE = 16

interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** Posizione dell'elemento del passo, seguita a ogni fotogramma (la pagina può ancora muoversi). Null se non c'è. */
function useTargetBox(target: string | null): Box | null | undefined {
  const [box, setBox] = useState<Box | null | undefined>(undefined)
  useEffect(() => {
    setBox(undefined)
    if (!target) return
    let frame = 0
    let last = ''
    const started = performance.now()
    let scrolled = false
    const tick = (): void => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${target}"]`)
      if (el) {
        if (!scrolled) {
          el.scrollIntoView({ block: 'nearest' })
          scrolled = true
        }
        const r = el.getBoundingClientRect()
        const key = `${r.top}|${r.left}|${r.width}|${r.height}`
        if (key !== last) {
          last = key
          setBox({ top: r.top, left: r.left, width: r.width, height: r.height })
        }
      } else if (performance.now() - started > 700 && last !== 'none') {
        // L'elemento non c'è (per esempio nessuna sessione): il passo si mostra al centro.
        last = 'none'
        setBox(null)
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return box
}

/** Tour guidato: oscura la finestra tranne l'elemento spiegato, con una scheda accanto. */
export function Tour() {
  const step = useUi((s) => s.tourStep)
  const setStep = useUi((s) => s.setTourStep)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const current = step === null ? null : TOUR_STEPS[step]
  const box = useTargetBox(current?.target ?? null)
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(190)
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight })

  // Il tour parte sempre dalla Panoramica, dove ci sono tutti gli elementi spiegati.
  useEffect(() => {
    if (step === 0 && pathname !== '/') navigate('/')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  useEffect(() => {
    const onResize = (): void => setView({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight)
  }, [step, box === null])

  const total = TOUR_STEPS.length
  const close = (): void => setStep(null)
  const next = (): void => setStep(step !== null && step < total - 1 ? step + 1 : null)
  const back = (): void => {
    if (step !== null && step > 0) setStep(step - 1)
  }

  useEffect(() => {
    if (step === null) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close()
      else if (e.key === 'ArrowRight' || e.key === 'Enter') next()
      else if (e.key === 'ArrowLeft') back()
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  })

  if (step === null || !current) return null

  // Riquadro attorno all'elemento, tenuto dentro la finestra (la barra del contesto è larga quanto la finestra).
  let hole: Box | null = null
  if (box) {
    const left = Math.max(box.left - PAD, 4)
    const right = Math.min(box.left + box.width + PAD, view.w - 4)
    const top = Math.max(box.top - PAD, 4)
    const bottom = Math.min(box.top + box.height + PAD, view.h - 4)
    hole = { top, left, width: right - left, height: bottom - top }
  }

  // Scheda sotto l'elemento se c'è posto, altrimenti sopra, altrimenti dentro in basso; al centro se l'elemento manca.
  let cardTop: number
  let cardLeft: number
  if (hole) {
    const below = hole.top + hole.height + GAP
    const above = hole.top - GAP - cardH
    cardTop = below + cardH <= view.h - EDGE ? below : above >= EDGE ? above : hole.top + hole.height - cardH - GAP
    cardLeft = Math.min(Math.max(hole.left + hole.width / 2 - CARD_W / 2, EDGE), view.w - CARD_W - EDGE)
  } else {
    cardTop = view.h / 2 - cardH / 2
    cardLeft = view.w / 2 - CARD_W / 2
  }

  const last = step === total - 1

  return createPortal(
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label={`Tour guidato, passo ${step + 1} di ${total}: ${current.title}`}>
      {/* Blocca i clic sull'app durante il tour. */}
      <div className="absolute inset-0" />
      {box !== undefined && (
        <motion.div
          className="pointer-events-none absolute rounded-2xl"
          initial={false}
          animate={
            hole
              ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height, opacity: 1 }
              : { top: view.h / 2, left: view.w / 2, width: 0, height: 0, opacity: 1 }
          }
          transition={{ type: 'spring', stiffness: 380, damping: 36 }}
          style={{
            boxShadow: '0 0 0 9999px rgb(6 9 14 / 0.76), 0 0 0 1.5px rgb(207 227 255 / 0.55), 0 0 28px 2px rgb(207 227 255 / 0.18)'
          }}
        />
      )}
      <AnimatePresence mode="wait">
        {box !== undefined && (
          <motion.div
            key={step}
            ref={cardRef}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
            className="absolute rounded-2xl bg-ink-900 p-5 shadow-[0_18px_50px_rgb(0_0_0/0.5)] ring-1 ring-white/10"
            style={{ top: cardTop, left: cardLeft, width: CARD_W }}
          >
            <div className="flex items-start justify-between gap-4">
              <h3 className="display text-[19px] font-semibold leading-tight">{current.title}</h3>
              <button
                type="button"
                onClick={close}
                className="-mr-1.5 -mt-1 flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[12px] text-faint transition-colors hover:bg-white/[0.06] hover:text-fg"
              >
                Salta il tour <X size={13} />
              </button>
            </div>
            <p className="mt-2 text-[14px] leading-relaxed text-muted">{current.text}</p>
            <div className="mt-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-1" aria-hidden="true">
                  {TOUR_STEPS.map((_, i) => (
                    <span
                      key={i}
                      className={`h-1.5 rounded-full transition-all duration-300 ${i === step ? 'w-5 bg-glow' : i < step ? 'w-1.5 bg-fg/45' : 'w-1.5 bg-ink-600'}`}
                    />
                  ))}
                </div>
                <span className="num text-[12px] text-faint">
                  {step + 1} di {total}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {step > 0 && <Button onClick={back}>Indietro</Button>}
                <Button variant="primary" onClick={next} autoFocus>
                  {last ? 'Fine' : 'Avanti'}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  )
}
