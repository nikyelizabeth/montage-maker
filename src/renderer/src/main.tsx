import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

const view = new URLSearchParams(location.search).get('view')

if (location.hash === '#text-worker') void import('./text/worker').then((m) => m.startTextWorker())
// Which panel a view shows; its rights come from the main process's window registry, never from this.
else if (view === 'monitor') {
  const q = new URLSearchParams(location.search)
  void import('./MonitorApp').then((m) => m.mountMonitor(q.get('scene') ?? '', q.get('panel') ?? ''))
} else if (view) void import('./ViewApp').then((m) => m.mountView(view, new URLSearchParams(location.search).get('section') ?? undefined))
else
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
