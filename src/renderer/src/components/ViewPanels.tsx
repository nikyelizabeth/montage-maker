import { useEffect, useMemo, useState } from 'react'
import { setInspectorKind } from '../store/inspectorKind'
import { montageTimeline } from '../../../shared/montage/generate'
import { shuffle } from '../../../shared/timeline'
import { PANEL_SECTIONS, windowKey, type PanelId } from '../../../shared/workspace'
import type { Project } from '../../../shared/types'
import { readMusic } from '../../../shared/music/model'
import { FLAGS } from '../../../shared/startup'
import { useTrackCommands } from './music/useTrackCommands'
import { editAudio, editMedia, editPanel, editRender } from '../store/renderEdits'
import { uiCmd, uiSet, useUi } from '../store/viewUi'
import { useShared } from '../store/viewReplica'
import { AudioPanel } from './AudioPanel'
import { InspectorShell } from './InspectorShell'
import { JobsPanel } from './JobsPanel'
import { HistoryPanel } from './HistoryPanel'
import { EditIndexPanel } from './EditIndexPanel'
import { MediaLibrary } from './MediaLibrary'
import { MixerPanel } from './MixerPanel'
import { montageSections, type MontageCtx, type SectionDef } from './montageSections'
import { PanelMediaList } from './PanelMediaList'
import { Section } from './Section'

/**
 * The content of Properties, Library (media and music), Mixer and Jobs in a window of their own (D3.6). The very same
 * components as in the editor: the project comes from the replica, edits go through the store (which sends them to the
 * editor as intents), and what only the editor can do (dialogs, import, export, saved looks) is a command to it.
 */
function useCtx(project: Project): MontageCtx {
  const ui = useUi()
  const timeline = useMemo(() => montageTimeline(project.arrangement, project.media, project.render.audioMix?.autoCrossfade ?? 0), [project])
  const onImport = (paths: string[], recursive = true): void => uiCmd('import', { paths, recursive })
  return {
    project,
    timeline,
    library: (
      <MediaLibrary
        media={project.media}
        settings={project.render}
        arrangement={project.arrangement}
        scan={ui.scan}
        onCancelScan={() => uiCmd('cancelScan')}
        onChange={(fn) => editMedia('Edit library', fn)}
        onImport={onImport}
        onShuffle={() => editMedia('Shuffle library', (m) => shuffle(m))}
        onAssign={(ids) => uiCmd('assign', ids, true)}
        onAddToPanel={(ids, panel) => uiCmd('addToPanel', { panel, ids }, true)}
        onRelink={(ids) => uiCmd('relink', ids, true)}
        onFromLibrary={() => uiCmd('fromLibrary', 'media', true)}
      />
    ),
    music: <AudioPanel audio={project.audio} onChange={(next) => editAudio('Edit music', next)} onImport={onImport} onFromLibrary={() => uiCmd('fromLibrary', 'music', true)} />,
    // The preview itself plays in the editor.
    preview: null,
    selectedPanel: ui.panel,
    onSelectPanel: (i) => uiSet('panel', i),
    panelMedia: (panel) => <PanelMediaList project={project} panel={panel} onAdd={() => uiCmd('addToPanel', { panel }, true)} />,
    onRender: editRender,
    onPanel: editPanel,
    onReroll: () => uiCmd('reroll', undefined, true),
    onExport: () => uiCmd('export', undefined, true),
    presets: ui.presets.layout,
    onPresets: (list) => uiCmd('presets', { kind: 'layout', list }),
    layerPresets: ui.presets.layer,
    onLayerPresets: (list) => uiCmd('presets', { kind: 'layer', list }),
    textPresets: ui.presets.text,
    onTextPresets: (list) => uiCmd('presets', { kind: 'text', list }),
    filterPresets: ui.presets.filter,
    onFilterPresets: (list) => uiCmd('presets', { kind: 'filter', list })
  }
}

/** Order of the sections in the editor's regions. */
const ORDER: Partial<Record<PanelId, string[]>> = {
  library: ['media', 'music'],
  properties: ['clips', 'layers', 'text', 'layout', 'effects', 'sound', 'mediaItem', 'lengths', 'exportSummary', 'notes']
}

function SectionList({ ctx, ids, only }: { ctx: MontageCtx; ids: readonly string[]; only?: string }): React.JSX.Element {
  const defs = montageSections(ctx, true)
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const list = (only ? [only] : ids).map((id) => defs[id]).filter((d): d is SectionDef => !!d)
  return (
    <>
      {list.map((d) => (
        <Section key={d.id} id={d.id} title={d.title} summary={d.summary} warnings={d.warnings} info={d.info} open={only ? true : (open[d.id] ?? d.open.advanced)} onToggle={(o) => setOpen({ ...open, [d.id]: o })}>
          {d.body}
        </Section>
      ))}
    </>
  )
}

function DetachedInspector({ ctx, ids }: { ctx: MontageCtx; ids: readonly string[] }): React.JSX.Element {
  const ui = useUi()
  const defs = montageSections(ctx, true)
  useEffect(() => setInspectorKind(ui.kind), [ui.kind])
  // Pop-out Properties from Video / Music Video: same Montage | Selection switcher (studio remembered as video by default).
  return <InspectorShell defs={defs} ids={ids} prefs={ui.inspector} onPrefs={(p) => uiCmd('inspector', p)} studio="video" />
}

/** A panel with sections (Properties, Library), or one section of it on its own. */
export function SectionsBody({ panel, section }: { panel: PanelId; section?: string }): React.JSX.Element | null {
  const shared = useShared()
  if (!shared) return null
  return <SectionsInner project={shared.project} panel={panel} section={section} />
}

function SectionsInner({ project, panel, section }: { project: Project; panel: PanelId; section?: string }): React.JSX.Element {
  const ctx = useCtx(project)
  const ids = ORDER[panel] ?? PANEL_SECTIONS[panel]
  // The whole Properties panel in a window of its own is the Inspector; its state is the editor's (shared, per profile).
  if (panel === 'properties' && !section) return <DetachedInspector ctx={ctx} ids={ids} />
  return <SectionList ctx={ctx} ids={ids} only={section} />
}

/** The section's title for the window's header. */
export const sectionTitle = (panel: PanelId, section: string): string => {
  const key = windowKey(panel, section)
  return TITLES[key] ?? section
}
const TITLES: Record<string, string> = {
  'library:media': 'Media',
  'library:music': 'Music',
  'properties:layout': 'Layout and panels',
  'properties:clips': 'Clips',
  'properties:layers': 'Overlays',
  'properties:text': 'Titles & text',
  'properties:effects': 'Effects',
  'properties:sound': 'Sound',
  'properties:lengths': 'Item length',
  'properties:output': 'Export settings',
  'properties:batch': 'Several videos',
  'properties:exportSummary': 'Export',
  'properties:notes': 'Notes'
}

/**
 * The Mixer in a window of its own. When the project has a song with tracks (Music Video), the window shows the same
 * `music/Mixer` strips as the docked full mixer (MixerPanel `combined`); the editor's workspace is not mounted here, so the
 * track commands (Add group / Add return) are bound for this window.
 */
export function MixerBody(): React.JSX.Element {
  const shared = useShared()
  const music = shared?.project.music
  const song = useMemo(() => {
    if (!FLAGS.musicStudio) return null
    const read = readMusic(music)
    return read.status === 'ok' && read.section.tracks.length > 0 ? read.section : null
  }, [music])
  useTrackCommands(song)
  return <MixerPanel windowed combined={!!song} />
}

export function JobsBody(): React.JSX.Element | null {
  const ui = useUi()
  if (!ui.performance) return null
  return (
    <JobsPanel
      jobs={ui.jobs}
      performance={ui.performance}
      onPerformance={(p) => uiCmd('performance', p)}
      onOpenPerformance={() => uiCmd('openPerformance', undefined, true)}
      onAddOutputs={(id) => uiCmd('jobOutputs', { id, use: false }, true)}
      onUseOutputs={(id) => uiCmd('jobOutputs', { id, use: true }, true)}
      onOpenSplit={(file) => uiCmd('openSplit', file, true)}
    />
  )
}

/** Edit History in its own window (E7); jumps go to the editor as intents. */
export function HistoryBody(): React.JSX.Element {
  return <HistoryPanel windowed />
}

/** Edit index in its own window (CE-edit-index); selection syncs through the shared selection store. */
export function EditIndexBody(): React.JSX.Element {
  return <EditIndexPanel windowed />
}
