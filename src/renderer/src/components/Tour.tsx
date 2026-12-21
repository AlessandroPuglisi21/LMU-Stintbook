import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { useUi } from '../store/ui'
import { useData } from '../store/data'
import { trackSummaries } from '../lib/stats'
import { buildRivals } from '../lib/field'
import { driverPath, sessionPath, trackPath } from '../lib/routes'
import { Button } from './Button'

interface TourStep {
  /** Pagina da aprire per questo passaggio; senza, si resta dove si è. */
  route?: string
  /** Valore di data-tour dell'elemento da mettere in luce (il primo nella pagina). */
  target: string
  /** Altezza massima del riquadro: di una tabella o di una griglia lunga basta l'inizio. */
  maxHeight?: number
  title: string
  text: string
}

/**
 * I passaggi del tour, con le pagine vere dell'utente: la sessione più recente con altri piloti,
 * la pista più guidata e il pilota incontrato più spesso. Quelli senza dati (nessun pilota online) si saltano.
 */
export function useTourSteps(): TourStep[] {
  const mine = useData((s) => s.mine)
  const playerName = useData((s) => s.playerName)
  return useMemo(() => {
    const byDate = [...mine].sort((a, b) => b.date - a.date)
    const session = byDate.find((m) => m.session.drivers.filter((d) => d.laps.length > 0).length >= 2) ?? byDate[0]
    const track = trackSummaries(mine)[0]?.track
    const rival = playerName ? buildRivals(mine, playerName).sort((a, b) => b.meetings.length - a.meetings.length)[0]?.name : undefined
    const steps: (TourStep | false | null | undefined | "")[] = [
      {
        route: '/',
        target: 'last-session',
        title: 'Panoramica',
        text: "Si apre sempre qui: l'ultima sessione con il giro migliore e i settori, poi gli ultimi 30 giorni e i record battuti di recente."
      },
      {
        route: '/sessioni',
        target: 'sessions',
        maxHeight: 300,
        title: 'Sessioni',
        text: "Tutte le prove, qualifiche e gare, dalla più recente. Un omino vuol dire giocatore singolo, due omini online. Sopra la tabella filtri per tipo e periodo; clic su una riga per aprirla."
      },
      session && {
        route: sessionPath(session.id),
        target: 'session-summary',
        title: 'Una sessione',
        text: "Aprendo una sessione trovi il giro migliore con i tre settori, il giro ideale (la somma dei tuoi settori migliori), il passo e la costanza."
      },
      session && {
        route: `${sessionPath(session.id)}?scheda=classifica`,
        target: 'session-standings',
        maxHeight: 340,
        title: 'Classifica',
        text: "Chi è arrivato dove, con distacchi e giro migliore. Le frecce dicono le posizioni guadagnate o perse. Con Immagine crei la classifica da condividere; clic su un pilota per confrontarti."
      },
      session && {
        route: `${sessionPath(session.id)}?scheda=giri`,
        target: 'session-laps',
        maxHeight: 340,
        title: 'Giri',
        text: 'Ogni giro con i suoi settori. Viola è il tuo record di sempre, verde il migliore della sessione, giallo un giro più lento del precedente. In grigio i giri non puliti, come il primo e quelli ai box.'
      },
      session && {
        route: `${sessionPath(session.id)}?scheda=riepilogo`,
        target: 'session-charts',
        maxHeight: 420,
        title: 'Riepilogo',
        text: 'I numeri e i grafici della sessione: tempi giro per giro, settori, gomme e carburante, e in gara la posizione.'
      },
      {
        route: '/garage',
        target: 'garage',
        maxHeight: 300,
        title: 'Garage',
        text: "Le auto che hai guidato, divise per classe, con sessioni, km e ore. Aprine una per i tuoi record con quell'auto su ogni pista."
      },
      {
        route: '/piste',
        target: 'tracks',
        maxHeight: 372,
        title: 'Piste',
        text: 'I circuiti che hai guidato, con il tuo record. Più in basso ci sono le altre piste di LMU e i DLC che possiedi.'
      },
      track && {
        route: trackPath(track),
        target: 'track-hero',
        title: 'Una pista',
        text: "Il tuo record con l'auto scelta in alto a destra. Sotto trovi Andamento (il record nel tempo e dove migliorare settore per settore), Le tue sessioni e la classifica tra i piloti incontrati."
      },
      {
        route: '/piloti',
        target: 'drivers',
        maxHeight: 300,
        title: 'Piloti',
        text: 'Chi hai incontrato online: quante volte hai chiuso davanti in gara o girato più veloce, e il distacco medio sul giro.'
      },
      rival && {
        route: driverPath(rival),
        target: 'driver-duel',
        maxHeight: 440,
        title: 'Confronto con un pilota',
        text: 'Testa a testa nella stessa sessione: giro per giro, settore per settore, oppure due giri a scelta. Si vede subito dove guadagni e dove perdi.'
      },
      {
        route: '/',
        target: 'context',
        title: 'Filtra e cerca',
        text: "Scegli una classe, un'auto o una pista e tutte le sezioni mostrano solo quello. Per arrivare subito a qualcosa c'è la ricerca in alto (Ctrl+K). Il tour si rivede da Impostazioni."
      }
    ]
    return steps.filter((x): x is TourStep => !!x)
  }, [mine, playerName])
}

const PAD = 8
const GAP = 14
const CARD_W = 360
const EDGE = 16
/** Dove finisce l'inizio dell'elemento quando la pagina deve scorrere. */
const SCROLL_TOP = 170

interface Box {
  top: number
  left: number
  width: number
  height: number
}

/**
 * Posizione dell'elemento del passo, seguita a ogni fotogramma (la pagina può ancora muoversi).
 * `target` dice a quale passo si riferisce: finché non coincide, il riquadro resta dov'era.
 * `box` è null se l'elemento non c'è (per esempio nessun pilota incontrato).
 */
function useTargetBox(target: string | null): { target: string | null; box: Box | null } {
  const [state, setState] = useState<{ target: string | null; box: Box | null }>({ target: null, box: null })
  useEffect(() => {
    if (!target) {
      // Tour chiuso: la prossima volta si riparte senza posizioni vecchie.
      setState({ target: null, box: null })
      return
    }
    let frame = 0
    let last = ''
    let scrolled = false
    const started = performance.now()
    const tick = (): void => {
      // La pagina precedente esce in 180 ms: si aspetta un attimo prima di cercare.
      const el = performance.now() - started > 120 ? document.querySelector<HTMLElement>(`[data-tour="${target}"]`) : null
      if (el) {
        let r = el.getBoundingClientRect()
        // Se l'elemento comincia nella metà bassa della finestra (o sopra), la pagina scorre
        // finché il suo inizio sta in alto, con il contesto della pagina ancora visibile sopra.
        if (!scrolled) {
          scrolled = true
          if (r.top > window.innerHeight * 0.55 || r.top < 60) {
            const scroller = el.closest('main')
            if (scroller) scroller.scrollBy({ top: r.top - SCROLL_TOP })
            else el.scrollIntoView({ block: 'start' })
            r = el.getBoundingClientRect()
          }
        }
        const key = `${r.top}|${r.left}|${r.width}|${r.height}`
        if (key !== last) {
          last = key
          setState({ target, box: { top: r.top, left: r.left, width: r.width, height: r.height } })
        }
      } else if (performance.now() - started > 900 && last !== 'none') {
        last = 'none'
        setState({ target, box: null })
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return state
}

/** Tour guidato tra le sezioni: oscura la finestra tranne l'elemento spiegato, con una scheda accanto. */
export function Tour() {
  const step = useUi((s) => s.tourStep)
  const setStep = useUi((s) => s.setTourStep)
  const navigate = useNavigate()
  const steps = useTourSteps()
  const current = step === null ? null : (steps[step] ?? null)
  const found = useTargetBox(current?.target ?? null)
  const ready = !!current && found.target === current.target
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardH, setCardH] = useState(200)
  const [view, setView] = useState({ w: window.innerWidth, h: window.innerHeight })

  // Ogni passaggio apre la sua pagina (il primo aggiunge una voce alla cronologia, gli altri la sostituiscono).
  useEffect(() => {
    if (current?.route) navigate(current.route, { replace: step !== 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

  useEffect(() => {
    const onResize = (): void => setView({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useLayoutEffect(() => {
    if (cardRef.current) setCardH(cardRef.current.offsetHeight)
  }, [step, ready, found.box === null])

  const total = steps.length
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

  // Riquadro attorno all'elemento, dentro la finestra e al massimo alto maxHeight.
  const box = found.box
  let hole: Box | null = null
  if (box) {
    const left = Math.max(box.left - PAD, 4)
    const right = Math.min(box.left + box.width + PAD, view.w - 4)
    const top = Math.max(box.top - PAD, 4)
    let bottom = Math.min(box.top + box.height + PAD, view.h - 4)
    if (current.maxHeight) bottom = Math.min(bottom, top + current.maxHeight)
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
      {/* L'oscuramento è l'ombra del riquadro: tra un passaggio e l'altro il riquadro si sposta, il buio resta. */}
      <motion.div
        className="pointer-events-none absolute rounded-2xl"
        initial={{ top: view.h / 2, left: view.w / 2, width: 0, height: 0 }}
        animate={hole ? { top: hole.top, left: hole.left, width: hole.width, height: hole.height } : ready ? { top: view.h / 2, left: view.w / 2, width: 0, height: 0 } : {}}
        transition={{ type: 'spring', stiffness: 320, damping: 34 }}
        style={{
          boxShadow: hole
            ? '0 0 0 9999px rgb(6 9 14 / 0.76), 0 0 0 1.5px rgb(207 227 255 / 0.55), 0 0 28px 2px rgb(207 227 255 / 0.18)'
            : '0 0 0 9999px rgb(6 9 14 / 0.76)'
        }}
      />
      <AnimatePresence mode="wait">
        {ready && (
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
                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-ink-700" aria-hidden="true">
                  <motion.div
                    className="h-full rounded-full bg-glow"
                    initial={false}
                    animate={{ width: `${((step + 1) / total) * 100}%` }}
                    transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1] }}
                  />
                </div>
                <span className="num whitespace-nowrap text-[12px] text-faint">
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
