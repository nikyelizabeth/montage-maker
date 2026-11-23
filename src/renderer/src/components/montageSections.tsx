import type { Timeline } from '../../../shared/timeline'
import { ClipInspector } from './ClipInspector'
import type { EditorMode, FilterPreset, LayerPreset, LayoutPreset, PanelConfig, Project, RenderSettings, TextPreset } from '../../../shared/types'
import type { LookPreset } from '../../../shared/colour/lookPreset'
import { layersSummary, LayersPanel, layerWarnings } from './LayersPanel'
import { TextPanel, textsSummary, textWarnings } from './TextPanel'
import { maxPanelsShown } from './LayoutPanel'
import { PanelsPanel, panelsSummary } from './PanelsPanel'
import { projectEffects } from '../../../shared/montage/effects'
import { filterRuleText, transitionRuleText } from './EffectRules'
import { EffectsPanel } from './EffectsPanel'
import { backgroundRuleText } from './BackgroundFields'
import {
  BatchFields,
  batchSummary,
  ItemLengthFields,
  itemLengthSummary,
  MusicTimingFields,
  musicTimingSummary,
  OutputFields,
  outputSummary
} from './SettingsPanel'
import { mixSummary, MixFields, transitionWarnings } from './SoundAndTransitions'
import { montageNotes, Summary } from './Summary'
import { formatTime } from '../../../shared/timeline'
import { notesSummary } from '../../../shared/montage/notes'
import { NotesPanel } from './NotesPanel'

/** Everything the montage workspace shows, whichever mode lays it out. */
import { MediaItemFields } from './MediaItemFields'

export interface MontageCtx {
  project: Project
  timeline: Timeline
  library: React.ReactNode
  music: React.ReactNode
  preview: React.ReactNode
  selectedPanel: number
  onSelectPanel: (i: number) => void
  /** A panel's own files, shown in its Panel settings. */
  panelMedia?: (panel: number) => React.ReactNode
  onRender: (patch: Partial<RenderSettings>) => void
  onPanel: (i: number, patch: Partial<PanelConfig>) => void
  onReroll: () => void
  onExport: () => void
  /** Layouts saved from the designer (app settings). */
  presets: LayoutPreset[]
  onPresets: (presets: LayoutPreset[]) => void
  /** Overlay looks saved from the Layers section (app settings). */
  layerPresets: LayerPreset[]
  onLayerPresets: (presets: LayerPreset[]) => void
  /** Text styles saved from the text inspector (app settings). */
  textPresets: TextPreset[]
  onTextPresets: (presets: TextPreset[]) => void
  /** Filter looks saved from the effect editors (app settings). */
  filterPresets: FilterPreset[]
  onFilterPresets: (presets: FilterPreset[]) => void
  /** COLOUR-C4 named look presets (grade / LUT / effects) in profile settings. */
  lookPresets?: LookPreset[]
  onLookPresets?: (presets: LookPreset[]) => void
  /** Opens Preferences (the Inspector's project overview links to it). Not available in a detached window. */
  onPreferences?: () => void
}

export interface SectionDef {
  id: string
  title: string
  summary?: string
  warnings?: string[]
  info?: React.ReactNode
  body: React.ReactNode
  /** Resets this section's settings to their defaults (UI-7a hook: the Inspector shows "Reset" only for sections that provide one). */
  reset?: () => void
  /** Expanded until the user changes it. */
  open: Record<EditorMode, boolean>
}

/** Every collapsible section id in either mode (for Expand all / Collapse all). */
export const SECTION_IDS = ['media', 'layout', 'lengths', 'music', 'overview', 'clips', 'layers', 'text', 'effects', 'sound', 'output', 'batch', 'exportSummary', 'notes', 'quickAdvanced']

/** Montage-wide effects, plus how many scenes, panels and clips set their own. */
function effectsSummary(p: Project): string {
  const fx = projectEffects(p.render)
  let own = 0
  for (const sc of p.arrangement.scenes) {
    if (sc.effects) own++
    for (const pa of sc.panels) {
      if (pa.effects) own++
      for (const c of pa.clips) if (c.effects) own++
    }
  }
  const bg = fx.background?.mode === 'override' ? `Background: ${backgroundRuleText(fx.background, p)} · ` : ''
  return `${bg}Filters: ${filterRuleText(fx.filter)} · Transitions: ${transitionRuleText(fx.transition)}${own ? ` · ${own.toLocaleString()} local override${own === 1 ? '' : 's'}` : ''}`
}

const MUSIC_NOTE = /^Music is|The end will be silent/
const PANEL_NOTE = /won't play|will be black/

/** `advanced`: laid out by Advanced Mode (offers the Advanced-only frame rates). */
export function montageSections(ctx: MontageCtx, advanced = false): Record<string, SectionDef> {
  const { project: p, timeline } = ctx
  const s = p.render
  const notes = montageNotes(timeline, s, p.media.length)
  const missing = p.media.filter((m) => m.missing).length
  const missingAudio = p.audio.filter((a) => a.missing).length
  const kinds = { image: 0, gif: 0, video: 0, model3d: 0 }
  for (const m of p.media) kinds[m.kind]++

  return {
    media: {
      id: 'media',
      title: 'Media',
      summary: p.media.length
        ? `${p.media.length.toLocaleString()} items · ${kinds.image.toLocaleString()} photos · ${kinds.gif.toLocaleString()} GIFs · ${kinds.video.toLocaleString()} videos`
        : 'No media yet',
      warnings: missing ? [`${missing.toLocaleString()} file${missing === 1 ? ' is' : 's are'} missing. Use "Relink missing…" to find them.`] : [],
      info: 'Photos, GIFs and videos for the montage. Drag to reorder, assign items to panels, or set a length per item.',
      body: ctx.library,
      open: { quick: true, advanced: true }
    },
    layout: {
      id: 'layout',
      title: 'Layout and panels',
      summary: panelsSummary(s, p.arrangement.scenes.length),
      warnings: notes.filter((n) => PANEL_NOTE.test(n)),
      info: 'The layout (a fixed one, or automatic scenes), spacing and framing, how panels switch, and what each panel plays. Select a panel to change its own settings.',
      body: (
        <PanelsPanel
          settings={s}
          panels={p.panels}
          timeline={timeline}
          selected={Math.min(ctx.selectedPanel, maxPanelsShown(s) - 1)}
          mediaList={ctx.panelMedia?.(Math.min(ctx.selectedPanel, maxPanelsShown(s) - 1))}
          presets={ctx.presets}
          onSelect={ctx.onSelectPanel}
          onSettings={ctx.onRender}
          onPanel={ctx.onPanel}
          onPresets={ctx.onPresets}
          onReroll={ctx.onReroll}
        />
      ),
      open: { quick: true, advanced: true }
    },
    mediaItem: {
      id: 'mediaItem',
      title: 'Media item',
      summary: 'Filter and length of the items selected in the Media list',
      info: 'The colour filter and the on-screen length of the photos, GIFs and videos selected in the Media list. They moved here from the cards; the settings are the same.',
      body: <MediaItemFields />,
      open: { quick: true, advanced: true }
    },
    lengths: {
      id: 'lengths',
      title: 'Item length',
      summary: itemLengthSummary(s),
      info: 'How long each photo, GIF and video stays on screen, unless a panel or the item itself says otherwise.',
      body: <ItemLengthFields settings={s} onChange={ctx.onRender} />,
      open: { quick: true, advanced: true }
    },
    music: {
      id: 'music',
      title: 'Music',
      summary: p.audio.length ? `${p.audio.length} track${p.audio.length === 1 ? '' : 's'} · ${formatTime(timeline.audioDuration)} · ${musicTimingSummary(s)}` : 'No music',
      warnings: [
        ...(missingAudio ? [`${missingAudio} music file${missingAudio === 1 ? ' is' : 's are'} missing.`] : []),
        ...notes.filter((n) => MUSIC_NOTE.test(n))
      ],
      info: 'Songs play one after another. Choose whether the video follows the media or the music, and how the music ends.',
      body: (
        <>
          {ctx.music}
          <h3>Video length</h3>
          <MusicTimingFields settings={s} onChange={ctx.onRender} />
        </>
      ),
      open: { quick: true, advanced: false }
    },
    overview: {
      id: 'overview',
      title: 'Preview',
      summary: `${formatTime(timeline.videoDuration)} final video`,
      warnings: [],
      info: 'Plays the montage as it will be exported (at a lower resolution), with the music. Below: lengths of the media, the music, the video and each panel.',
      body: (
        <>
          {ctx.preview}
          <Summary timeline={timeline} settings={s} itemCount={p.media.length} compact={advanced} />
        </>
      ),
      open: { quick: true, advanced: true }
    },
    effects: {
      id: 'effects',
      title: 'Effects',
      summary: effectsSummary(p),
      warnings: transitionWarnings(p),
      info: 'The background behind the panels, filters, transitions and overlays repeated inside panels, for the whole montage, one scene, or one panel in a scene. Single clips are set in Clips. The narrowest setting wins; badges show where each one comes from.',
      body: <EffectsPanel project={p} saved={ctx.filterPresets} onSaved={ctx.onFilterPresets} />,
      open: { quick: false, advanced: false }
    },
    quickEffects: {
      id: 'effects',
      title: 'Effects',
      summary: effectsSummary(p),
      warnings: transitionWarnings(p),
      body: <EffectsPanel project={p} compact saved={ctx.filterPresets} onSaved={ctx.onFilterPresets} />,
      open: { quick: false, advanced: false }
    },
    output: {
      id: 'output',
      title: 'Export settings',
      summary: outputSummary(s),
      info: 'Picture size, frame rate and quality of the exported video. Changing these never reshuffles the montage.',
      body: <OutputFields settings={s} onChange={ctx.onRender} advanced={advanced} />,
      open: { quick: true, advanced: true }
    },
    notes: {
      id: 'notes',
      title: 'Notes',
      summary: notesSummary(p.notes),
      info: 'Free planning and production notes saved with the project (encrypted when it is protected). They are not part of the exported video. Copy or save them as a .txt file when you want them elsewhere.',
      body: <NotesPanel />,
      open: { quick: false, advanced: false }
    },
    // UI-8: the Inspector shows only this summary; Size, FPS, Quality and Several videos are in the Export step / dialog.
    exportSummary: {
      id: 'exportSummary',
      title: 'Export',
      summary: `${outputSummary(s)} · ${batchSummary(s)}`,
      info: 'Picture size, frame rate, quality and several videos are set in the Export step (Quick) or the export dialog. Changing them never reshuffles the montage.',
      body: (
        <div className="settings">
          <p>{outputSummary(s)}</p>
          <p>{batchSummary(s)}</p>
          <button
            title={p.media.length === 0 ? 'Add media first' : 'Open the export dialog: size, frame rate, quality, HDR, parts, several videos and where to save'}
            disabled={p.media.length === 0}
            onClick={ctx.onExport}
          >
            Open export settings…
          </button>
        </div>
      ),
      open: { quick: true, advanced: true }
    },
    sound: {
      id: 'sound',
      title: 'Sound',
      summary: mixSummary(p),
      info: 'Levels for the videos’ own sound and the music, mute and solo, a limiter, and editing of the music track. The preview plays what the export mixes.',
      body: <MixFields project={p} onChange={ctx.onRender} onPanel={ctx.onPanel} />,
      open: { quick: false, advanced: false }
    },
    clips: {
      id: 'clips',
      title: 'Clips',
      summary: p.arrangement.edited ? 'Timeline edited by hand' : 'Select clips in the timeline or the preview',
      info: 'Length, filter, flip and crop for the selected clips, their panel or scene, or the whole montage. Edit the order, trims and splits on the timeline.',
      body: (
        <ClipInspector
          saved={ctx.filterPresets}
          onSaved={ctx.onFilterPresets}
          lookPresets={ctx.lookPresets ?? []}
          onLookPresets={ctx.onLookPresets}
        />
      ),
      open: { quick: false, advanced: true }
    },
    layers: {
      id: 'layers',
      title: 'Overlays',
      summary: layersSummary(p),
      warnings: layerWarnings(p),
      info: 'Pictures, GIFs, videos and shapes laid over the montage, over the whole frame or cut to one panel. Drag the selected one on the preview to move it; drag its corner to resize.',
      body: <LayersPanel project={p} presets={ctx.layerPresets} onPresets={ctx.onLayerPresets} />,
      open: { quick: false, advanced: false }
    },
    text: {
      id: 'text',
      title: 'Titles & text',
      summary: textsSummary(p),
      warnings: textWarnings(p),
      info: 'Titles over the montage, scenes of their own (intros, outros, breaks, title cards and empty scenes; the montage gets longer), and scripts or subtitles shown block by block. Fonts can be installed ones or imported files.',
      body: <TextPanel project={p} presets={ctx.textPresets} onPresets={ctx.onTextPresets} />,
      open: { quick: false, advanced: false }
    },
    quickText: {
      id: 'text',
      title: 'Titles',
      summary: textsSummary(p),
      warnings: textWarnings(p),
      body: <TextPanel project={p} presets={ctx.textPresets} onPresets={ctx.onTextPresets} quick />,
      open: { quick: false, advanced: false }
    },
    batch: {
      id: 'batch',
      title: 'Several videos',
      summary: batchSummary(s),
      info: 'Export more than one video from the same project, optionally with a different order in each.',
      body: <BatchFields settings={s} onChange={ctx.onRender} />,
      open: { quick: false, advanced: false }
    }
  }
}
