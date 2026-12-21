import { useEffect, useRef, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { useData } from './store/data'
import { TopBar } from './components/TopBar'
import { ContextBar } from './components/ContextBar'
import { CommandPalette } from './components/CommandPalette'
import { ToastHost } from './components/Toast'
import { UpdateBanner } from './components/UpdateBanner'
import { LoadingScreen } from './components/LoadingScreen'
import { ErrorScreen } from './components/ErrorScreen'
import { Welcome } from './components/Welcome'
import { Tour } from './components/Tour'
import Home from './pages/Home'
import Sessions from './pages/Sessions'
import SessionDetail from './pages/SessionDetail'
import Garage from './pages/Garage'
import CarDetail from './pages/CarDetail'
import Tracks from './pages/Tracks'
import TrackDetail from './pages/TrackDetail'
import Drivers from './pages/Drivers'
import DriverDetail from './pages/DriverDetail'
import Settings from './pages/Settings'

function Content() {
  const status = useData((s) => s.status)
  const settings = useData((s) => s.settings)
  const location = useLocation()
  const scroller = useRef<HTMLElement>(null)

  const navType = useNavigationType()
  // Posizione di scorrimento di ogni voce della cronologia: tornando indietro si riparte da lì.
  const positions = useRef(new Map<string, number>())
  const currentKey = useRef(location.key)
  useEffect(() => {
    currentKey.current = location.key
  }, [location.key])

  useEffect(() => {
    const main = scroller.current
    if (!main) return
    const saved = navType === 'POP' ? positions.current.get(location.key) : undefined
    if (saved === undefined) {
      main.scrollTo({ top: 0 })
      return
    }
    // La pagina nuova compare dopo la transizione: si riprova finché è abbastanza alta (al massimo 1,5 s).
    let frame = 0
    const started = performance.now()
    const tryRestore = (): void => {
      const elapsed = performance.now() - started
      // Prima si aspetta che la pagina vecchia esca (transizione di 180 ms).
      if (elapsed > 220 && (main.scrollHeight - main.clientHeight >= saved || elapsed > 1500)) {
        main.scrollTo({ top: saved })
        return
      }
      frame = requestAnimationFrame(tryRestore)
    }
    frame = requestAnimationFrame(tryRestore)
    return () => cancelAnimationFrame(frame)
    // Solo al cambio di pagina, non ai cambi dei parametri dell'indirizzo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const isSettings = location.pathname.startsWith('/impostazioni')
  let body: ReactNode
  if (status === 'idle' || status === 'loading') body = <LoadingScreen />
  else if (status === 'error' && !isSettings) body = <ErrorScreen />
  else
    body = (
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
        >
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/sessioni" element={<Sessions />} />
            <Route path="/sessioni/:id" element={<SessionDetail />} />
            <Route path="/garage" element={<Garage />} />
            <Route path="/garage/:car" element={<CarDetail />} />
            <Route path="/piste" element={<Tracks />} />
            <Route path="/piste/:track" element={<TrackDetail />} />
            <Route path="/piloti" element={<Drivers />} />
            <Route path="/piloti/:name" element={<DriverDetail />} />
            <Route path="/impostazioni" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.div>
      </AnimatePresence>
    )

  // Nelle pagine di una singola sessione, auto o pilota il contesto non serve.
  const showContext = status === 'ready' && !isSettings && !/^\/(sessioni|piloti|garage)\/./.test(location.pathname)

  const showWelcome = status === 'ready' && settings?.welcomeDone === false

  return (
    <>
      <AnimatePresence>{showWelcome && <Welcome key="welcome" />}</AnimatePresence>
      <Tour />
      {showContext && <ContextBar />}
      <main
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto"
        onScroll={(e) => positions.current.set(currentKey.current, e.currentTarget.scrollTop)}
      >
        {body}
      </main>
    </>
  )
}

export default function App() {
  const init = useData((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])

  return (
    <MotionConfig reducedMotion="user">
      <HashRouter>
        <div className="flex h-full flex-col">
          <TopBar />
          <Content />
        </div>
        <CommandPalette />
        <ToastHost />
        <UpdateBanner />
      </HashRouter>
    </MotionConfig>
  )
}
