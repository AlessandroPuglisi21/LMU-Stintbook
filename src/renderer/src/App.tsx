import { useEffect, useRef } from 'react'
import { HashRouter, Route, Routes, useLocation } from 'react-router'
import { useData } from './store/data'
import { Sidebar } from './components/Sidebar'
import { ToastHost } from './components/Toast'
import { LoadingScreen } from './components/LoadingScreen'
import { ErrorScreen } from './components/ErrorScreen'
import Dashboard from './pages/Dashboard'
import Sessions from './pages/Sessions'
import SessionDetail from './pages/SessionDetail'
import Tracks from './pages/Tracks'
import TrackDetail from './pages/TrackDetail'
import Progress from './pages/Progress'
import Settings from './pages/Settings'

function Content() {
  const status = useData((s) => s.status)
  const location = useLocation()
  const scroller = useRef<HTMLElement>(null)

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [location.pathname])

  const isSettings = location.pathname.startsWith('/impostazioni')
  let body: React.ReactNode
  if (status === 'idle' || status === 'loading') body = <LoadingScreen />
  else if (status === 'error' && !isSettings) body = <ErrorScreen />
  else
    body = (
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/sessioni" element={<Sessions />} />
        <Route path="/sessioni/:id" element={<SessionDetail />} />
        <Route path="/piste" element={<Tracks />} />
        <Route path="/piste/:track" element={<TrackDetail />} />
        <Route path="/progressi" element={<Progress />} />
        <Route path="/impostazioni" element={<Settings />} />
        <Route path="*" element={<Dashboard />} />
      </Routes>
    )

  return (
    <main ref={scroller} className="min-w-0 flex-1 overflow-y-auto">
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
      <div className="flex h-full">
        <Sidebar />
        <Content />
      </div>
      <ToastHost />
    </HashRouter>
  )
}
