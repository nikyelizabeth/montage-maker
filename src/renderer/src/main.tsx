import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { followAppearance, startAppearance } from './appearance'
import { FLAGS } from '../../shared/startup'
import './fonts/fonts.css'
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
else if (view === 'ui-gallery') void import('./ui/Gallery').then((m) => m.mountGallery())
else if (view === 'live-studio') void import('./components/live/LiveWorkspace').then((m) => m.mountLiveWorkspace())
else if (view === 'audio-setup') void import('./components/music/AudioSetupPage').then((m) => m.mountAudioSetup())
else if (view === 'player') void import('./PlayerApp').then((m) => m.mountPlayer())
else if (view === 'pictureOutput') void import('./PictureOutputApp').then((m) => m.mountPictureOutput())
else if (view) void import('./ViewApp').then((m) => m.mountView(view, new URLSearchParams(location.search).get('section') ?? undefined))
else
  // Flags are decided by the main process (the dev override lives there); they are applied before the first render.
  void window.api
    .flags()
    .catch(() => null)
    .then((f) => {
      if (f && f.musicStudio === true) FLAGS.musicStudio = true
      createRoot(document.getElementById('root')!).render(
        <StrictMode>
          <App />
        </StrictMode>
      )
    })
