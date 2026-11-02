import { StrictMode, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { montageTimeline } from '../../shared/montage/generate'
import { layoutLabel, parseResolution } from '../../shared/montage/layouts'
import { insertedLabel } from '../../shared/montage/scenes'
import { isPanel, PANEL_TITLES, VIEW_READY } from '../../shared/workspace'
import { BrowserView } from './components/BrowserView'
import { TimelineView } from './components/TimelineView'
import { startViewMode, useShared, viewRedo, viewUndo } from './store/viewReplica'
import './styles.css'

/**
 * A detached window (D3.3b, D3.4): it follows the editor's project through `store/viewReplica` and edits only through
 * intents. No session load, autosave, lock timers or mutation calls. Closing the window docks the panel back (the
 * editor holds all state). Panels whose content depends on editor-only state show a header with the project summary
 * until they are made view-ready (`VIEW_READY`).
 */
function TimelineBody(): React.JSX.Element | null {
  const shared = useShared()
  const project = shared?.project
  const timeline = useMemo(
    () => (project ? montageTimeline(project.arrangement, project.media, project.render.audioMix?.autoCrossfade ?? 0) : null),
    [project]
  )
  const scenes = useMemo(() => {
    if (!project) return []
    const [w, h] = parseResolution(project.render.resolution)
    let n = 0
    return project.arrangement.scenes.map((s) => ({
      id: s.id,
      label: s.card ? insertedLabel(s) : `Scene ${++n}`,
      start: s.start,
      duration: s.duration,
      layout: s.card && !s.panels.length ? (s.card.inherit ? 'no panels' : `background ${s.card.color}`) : layoutLabel(s.layout, w, h)
    }))
  }, [project])
  if (!project || !timeline) return null
  return <TimelineView project={project} timeline={timeline} editable scenes={scenes} />
}

function ViewApp({ panel }: { panel: string }): React.JSX.Element {
  const shared = useShared()
  useEffect(() => startViewMode(), [])
  const known = isPanel(panel)
  const ready = known && VIEW_READY.includes(panel)
  const title = known ? PANEL_TITLES[panel] : 'Panel'
  return (
    <div className="view-window" data-panel={panel}>
      <header className="region-head view-head">
        <h2>{title}</h2>
        <span className="view-project">{shared ? (shared.name ?? shared.filePath ?? 'Untitled') : 'Waiting for the editor…'}</span>
        {panel === 'timeline' && shared && (
          <>
            <button disabled={!shared.undoLabel} title={shared.undoLabel ? `Undo ${shared.undoLabel}` : 'Nothing to undo'} onClick={() => viewUndo()}>
              Undo
            </button>
            <button disabled={!shared.redoLabel} title={shared.redoLabel ? `Redo ${shared.redoLabel}` : 'Nothing to redo'} onClick={() => viewRedo()}>
              Redo
            </button>
          </>
        )}
        <button title="Close this window; the panel returns to the main window" onClick={() => window.close()}>
          Dock back
        </button>
      </header>
      <div className="view-body">{panel === 'browser' ? <BrowserView /> : ready ? <TimelineBody /> : shared ? <p className="view-note">{title} cannot be shown in its own window yet.</p> : null}</div>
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
