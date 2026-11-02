import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'

const view = new URLSearchParams(location.search).get('view')

if (location.hash === '#text-worker') void import('./text/worker').then((m) => m.startTextWorker())
// Which panel a view shows; its rights come from the main process's window registry, never from this.
else if (view) void import('./ViewApp').then((m) => m.mountView(view))
else
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
