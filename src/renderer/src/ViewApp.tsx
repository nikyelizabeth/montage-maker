import { StrictMode, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { startViewMode, useShared } from './store/viewReplica'
import './styles.css'

/**
 * A detached window (D3.3b): read-only. No session load, autosave, lock timers or mutation calls; it follows the
 * editor's project through `store/viewReplica`. The panels themselves arrive with the pop-out UI (D3.4).
 */
function ViewApp({ panel }: { panel: string }): React.JSX.Element {
  const shared = useShared()
  useEffect(() => startViewMode(), [])
  return (
    <div className="view-window" data-panel={panel}>
      {shared ? `${panel}: ${shared.name ?? shared.filePath ?? 'Untitled'}` : 'Waiting for the editor…'}
    </div>
  )
}

export function mountView(panel: string): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ViewApp panel={panel} />
    </StrictMode>
  )
}
