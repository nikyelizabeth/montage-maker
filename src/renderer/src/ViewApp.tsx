import { StrictMode, useCallback, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { montageTimeline } from '../../shared/montage/generate'
import { layoutLabel, parseResolution } from '../../shared/montage/layouts'
import { insertedLabel } from '../../shared/montage/scenes'
import { POPOUT_SHORTCUTS } from '../../shared/shortcuts'
import { isPanel, isSection, type PanelId } from '../../shared/workspace'
import { canPopOut, panelTitle } from '../../shared/panelRegistry'
import { BrowserView } from './components/BrowserView'
import { readMusic, type MusicSection } from '../../shared/music/model'
import { Mixer } from './components/music/Mixer'
import { useTrackCommands } from './components/music/useTrackCommands'
import { PianoRoll } from './components/music/PianoRoll'
import { TransportBar, useTransportState } from './components/music/TransportBar'
import { Arrangement } from './components/music/Arrangement'
import { setMusicPlayhead } from './store/musicTransport'
import { TimelineView } from './components/TimelineView'
import { EditIndexBody, HistoryBody, JobsBody, MixerBody, SectionsBody, sectionTitle } from './components/ViewPanels'
import { registerCommands } from './store/commands'
import { effectiveCommands, initKeymapFromStorage } from './store/keymap'
import { startViewMode, useShared, viewRedo, viewUndo } from './store/viewReplica'
import { startViewUi, uiCmd, uiSet, useUi } from './store/viewUi'
import { useShortcuts } from './useShortcuts'
import './styles.css'

/**
 * A detached window (D3.3b, D3.4): it follows the editor's project through `store/viewReplica` and edits only through
 * intents. No session load, autosave, lock timers or mutation calls. Closing the window docks the panel back (the
 * editor holds all state). Panels whose content depends on editor-only state show a header with the project summary
 * until they are made view-ready (panel registry `popOut: 'view-ready'`).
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
    case 'history':
      return <HistoryBody />
    case 'editIndex':
      return <EditIndexBody />
    case 'transport':
      return <TransportBar sampleRate={48000} engineReady />
    case 'musicMixer':
      return <MusicBody render={(section) => <MixerBody2 section={section} />} />
    case 'pianoRoll':
      return <MusicBody render={(section) => <PianoRoll section={section} />} />
    case 'arrangement':
      return <MusicBody render={(section) => <ArrangementBody section={section} />} />
    default:
      return null
  }
}

/**
 * DAW-CARRY-5: a music panel in its own window reads the replicated `Project.music` and edits it only through intents (the
 * editor runs each as one `music` step; `shared/viewIntentPolicy` refuses anything outside the music section). A section that
 * cannot be edited (newer or damaged) says so instead of showing an empty panel.
 */
function MusicBody({ render }: { render: (section: MusicSection) => React.JSX.Element }): React.JSX.Element | null {
  const shared = useShared()
  const read = useMemo(() => readMusic(shared?.project.music), [shared?.project.music])
  if (!shared) return null
  if (read.status !== 'ok') return <p className="view-note" data-testid="view-music-unavailable">This project has no music section that can be edited here. Open Music Studio in the main window.</p>
  return render(read.section)
}

/** The music mixer in its own window: the editor's workspace is not mounted here, so bind the track commands (Add group / Add return) for this window. */
function MixerBody2({ section }: { section: MusicSection }): React.JSX.Element {
  useTrackCommands(section)
  return <Mixer section={section} />
}

/**
 * DAW-CARRY-5b: the Arrangement in its own window. Its playhead follows the editor's transport (`transportState` reaches views;
 * the editor's transport bar is what normally feeds the shared playhead store); clicks locate through `audio:transport`.
 */
function ArrangementBody({ section }: { section: MusicSection }): React.JSX.Element {
  const st = useTransportState()
  useEffect(() => {
    if (st?.playing) setMusicPlayhead(Math.max(0, st.samplePosition - st.outputLatencySamples))
  }, [st])
  return <Arrangement section={section} />
}

function ViewApp({ panel, section }: { panel: string; section?: string }): React.JSX.Element {
  const shared = useShared()
  useEffect(() => startViewMode(), [])
  useEffect(() => startViewUi(), [])
  // Same profile keymap as the editor so remapped undo/redo/lock chords match (separate renderer context).
  useEffect(() => {
    initKeymapFromStorage()
  }, [])
  // Pop-out subset only: undo / redo / lock through the shared effective table (POPOUT_SHORTCUTS).
  useEffect(
    () =>
      registerCommands({
        'edit.undo': { run: () => void viewUndo() },
        'edit.redo': { run: () => void viewRedo() },
        'security.lockNow': {
          run: () => {
            // Views cannot invoke settings; security:lock may also be editor-only — best-effort.
            void window.api.security.lock().catch(() => {})
          }
        }
      }),
    []
  )
  const isUnlocked = useCallback(() => true, [])
  const getStudio = useCallback(() => 'video' as const, [])
  const list = useCallback(() => effectiveCommands(), [])
  useShortcuts(isUnlocked, getStudio, { ids: POPOUT_SHORTCUTS, list })
  // The pop-out's title strip is the window's drag region when the window draws its own caption buttons.
  useEffect(() => {
    const o = (navigator as Navigator & { windowControlsOverlay?: { visible: boolean } }).windowControlsOverlay
    if (o?.visible) document.documentElement.dataset['chrome'] = 'integrated'
  }, [])
  // An extra Browser window (G7) has its own pages; it is not the Browser panel docked back.
  const extraBrowser = panel === 'browser' && new URLSearchParams(window.location.search).has('bw')
  const known = isPanel(panel)
  const ready = known && canPopOut(panel)
  const sec = known && isSection(panel, section) ? section : undefined
  const title = known ? (sec ? sectionTitle(panel, sec) : panelTitle(panel)) : 'Panel'
  // FIX-UX-DAW-CARRY-5-review F1/U1: one title "<Panel> — <project>" with the studio bar's Unsaved mark; the OS window title stays
  // generic (main keeps it free of file names). Undo/Redo (U3) in every pop-out that edits the project: the editor runs them on its
  // one history (music panels may send undo/redo, shared/viewIntentPolicy). Dock back always sits at the right edge.
  const projectName = shared ? (shared.name ?? (shared.filePath ? shared.filePath.split(/[\\/]/).pop()!.replace(/\.[^.]+$/, '') : 'Untitled')) : null
  const edits = panel === 'timeline' || panel === 'musicMixer' || panel === 'pianoRoll' || panel === 'arrangement'
  return (
    <div className="view-window" data-panel={panel}>
      <header className="region-head view-head">
        <h2 className="view-title" data-testid="view-title">
          {extraBrowser ? 'Browser window' : <>{title} <span className="view-project">— {projectName ?? 'Waiting for the editor…'}</span>{shared?.dirty ? <span className="view-unsaved" data-testid="view-unsaved"> • Unsaved</span> : null}</>}
        </h2>
        {edits && shared && (
          <>
            <button data-testid="view-undo" disabled={!shared.undoLabel} title={shared.undoLabel ? `Undo ${shared.undoLabel}` : 'Nothing to undo'} onClick={() => viewUndo()}>
              Undo
            </button>
            <button data-testid="view-redo" disabled={!shared.redoLabel} title={shared.redoLabel ? `Redo ${shared.redoLabel}` : 'Nothing to redo'} onClick={() => viewRedo()}>
              Redo
            </button>
          </>
        )}
        <button className="view-dock" data-testid="view-dock-back" title={extraBrowser ? 'Close this Browser window and its tabs' : 'Close this window; the panel returns to the main window'} onClick={() => window.close()}>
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
