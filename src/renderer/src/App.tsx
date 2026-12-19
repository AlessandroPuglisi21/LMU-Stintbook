import { useEffect, useRef, type ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { useData } from './store/data'
import { TopBar } from './components/TopBar'
import { ToastHost } from './components/Toast'
import { LoadingScreen } from './components/LoadingScreen'
import { ErrorScreen } from './components/ErrorScreen'
import Home from './pages/Home'
import Sessions from './pages/Sessions'
import SessionDetail from './pages/SessionDetail'
import Tracks from './pages/Tracks'
import TrackDetail from './pages/TrackDetail'
import Drivers from './pages/Drivers'
import DriverDetail from './pages/DriverDetail'
import Settings from './pages/Settings'

function Content() {
  const status = useData((s) => s.status)
  const location = useLocation()
  const scroller = useRef<HTMLElement>(null)

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [location.pathname])

  const isSettings = location.pathname.startsWith('/impostazioni')
  let body: ReactNode
  if (status === 'idle' || status === 'loading') body = <LoadingScreen />
  else if (status === 'error' && !isSettings) body = <ErrorScreen />
  else
    body = (
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/sessioni" element={<Sessions />} />
        <Route path="/sessioni/:id" element={<SessionDetail />} />
        <Route path="/piste" element={<Tracks />} />
        <Route path="/piste/:track" element={<TrackDetail />} />
        <Route path="/piloti" element={<Drivers />} />
        <Route path="/piloti/:name" element={<DriverDetail />} />
        <Route path="/impostazioni" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    )

  return (
    <main ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
      {body}
    </main>
  )
}

export default function App() {
  const init = useData((s) => s.init)
  useEffect(() => {
    void init()
  }, [init])

  return (
    <HashRouter>
      <div className="flex h-full flex-col">
        <TopBar />
        <Content />
      </div>
      <ToastHost />
    </HashRouter>
  )
}
