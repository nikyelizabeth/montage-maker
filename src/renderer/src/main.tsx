import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { followAppearance, startAppearance } from './appearance'
import './styles.css'

const view = new URLSearchParams(location.search).get('view')

// Theme first, before anything paints: Follow system until the editor says otherwise. Pop-outs and monitors follow the editor.
startAppearance()
if (view && location.hash !== '#text-worker') followAppearance()

if (location.hash === '#text-worker') void import('./text/worker').then((m) => m.startTextWorker())
// Which panel a view shows; its rights come from the main process's window registry, never from this.
else if (view === 'monitor') {
  const q = new URLSearchParams(location.search)
  void import('./MonitorApp').then((m) => m.mountMonitor(q.get('scene') ?? '', q.get('panel') ?? ''))
} else if (view === 'music-gallery') void import('./components/music/Gallery').then((m) => m.mountGallery())
else if (view === 'audio-setup') void import('./components/music/AudioSetupPage').then((m) => m.mountAudioSetup())
else if (view === 'player') void import('./PlayerApp').then((m) => m.mountPlayer())
else if (view) void import('./ViewApp').then((m) => m.mountView(view, new URLSearchParams(location.search).get('section') ?? undefined))
else
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
