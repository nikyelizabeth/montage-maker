import { StrictMode, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { montageTimeline } from '../../shared/montage/generate'
import { layoutLabel, parseResolution } from '../../shared/montage/layouts'
import { insertedLabel } from '../../shared/montage/scenes'
import { isPanel, isSection, PANEL_TITLES, VIEW_READY, type PanelId } from '../../shared/workspace'
import { BrowserView } from './components/BrowserView'
import { TransportBar } from './components/music/TransportBar'
import { TimelineView } from './components/TimelineView'
import { JobsBody, MixerBody, SectionsBody, sectionTitle } from './components/ViewPanels'
import { startViewMode, useShared, viewRedo, viewUndo } from './store/viewReplica'
import { startViewUi, uiCmd, uiSet, useUi } from './store/viewUi'
import './styles.css'

/**
 * A detached window (D3.3b, D3.4): it follows the editor's project through `store/viewReplica` and edits only through
 * intents. No session load, autosave, lock timers or mutation calls. Closing the window docks the panel back (the
 * editor holds all state). Panels whose content depends on editor-only state show a header with the project summary
 * until they are made view-ready (`VIEW_READY`).
 */
function TimelineBody(): React.JSX.Element | null {
  const shared = useShared()
  const ui = useUi()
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
  return (
    <TimelineView
      project={project}
      timeline={timeline}
      editable
      scenes={scenes}
      selectedScenes={ui.scenes.filter((id) => scenes.some((s) => s.id === id))}
      onSelectScenes={(ids) => uiSet('scenes', ids)}
      onAddMusic={() => uiCmd('fromLibrary', 'music', true)}
    />
  )
}

function Body({ panel, section }: { panel: PanelId; section?: string }): React.JSX.Element | null {
  switch (panel) {
    case 'browser':
      return <BrowserView />
    case 'timeline':
      return <TimelineBody />
    case 'library':
    case 'properties':
      return <SectionsBody panel={panel} section={section} />
    case 'mixer':
      return <MixerBody />
    case 'jobs':
      return <JobsBody />
    case 'transport':
      return <TransportBar sampleRate={48000} engineReady />
    // arrangement and musicMixer are registered but not view-ready: their editing goes through intents (not built yet)
    default:
      return null
  }
}

function ViewApp({ panel, section }: { panel: string; section?: string }): React.JSX.Element {
  const shared = useShared()
  useEffect(() => startViewMode(), [])
  useEffect(() => startViewUi(), [])
  // The pop-out's title strip is the window's drag region when the window draws its own caption buttons.
  useEffect(() => {
    const o = (navigator as Navigator & { windowControlsOverlay?: { visible: boolean } }).windowControlsOverlay
    if (o?.visible) document.documentElement.dataset['chrome'] = 'integrated'
  }, [])
  // An extra Browser window (G7) has its own pages; it is not the Browser panel docked back.
  const extraBrowser = panel === 'browser' && new URLSearchParams(window.location.search).has('bw')
  const known = isPanel(panel)
  const ready = known && VIEW_READY.includes(panel)
  const sec = known && isSection(panel, section) ? section : undefined
  const title = known ? (sec ? sectionTitle(panel, sec) : PANEL_TITLES[panel]) : 'Panel'
  return (
    <div className="view-window" data-panel={panel}>
      <header className="region-head view-head">
        <h2>{extraBrowser ? 'Browser window' : title}</h2>
        {!extraBrowser && <span className="view-project">{shared ? (shared.name ?? (shared.filePath ? shared.filePath.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '') : 'Untitled')) : 'Waiting for the editor…'}</span>}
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
        <button title={extraBrowser ? 'Close this Browser window and its tabs' : 'Close this window; the panel returns to the main window'} onClick={() => window.close()}>
          {extraBrowser ? 'Close window' : 'Dock back'}
        </button>
      </header>
      <div className="view-body">{ready ? (panel === 'browser' || shared ? <Body panel={panel} section={sec} /> : null) : shared ? <p className="view-note">{title} cannot be shown in its own window yet.</p> : null}</div>
    </div>
  )
}

export function mountView(panel: string, section?: string): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ViewApp panel={panel} {...(section ? { section } : {})} />
    </StrictMode>
  )
}
