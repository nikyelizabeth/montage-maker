import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { allRefs, laneFit, locate, refKey, type ClipRef, type MoveTarget } from '../../../shared/montage/edit'
import { recipeHash } from '../../../shared/montage/generate'
import { speedBadge } from '../../../shared/montage/speed'
import { alternateCount } from '../../../shared/montage/alternates'
import { withAlpha } from '../../../shared/appearance'
import type { Arrangement, ClipInstance, MusicClip, Scene, StretchFill } from '../../../shared/montage/model'
import { sourcePanel } from '../../../shared/montage/resolve'
import { isHidden, opacityOf } from '../../../shared/montage/panelOpacity'
import { laneJoins, sceneJoins } from '../../../shared/montage/transitions'
import { TRANSITION_LABELS } from '../../../shared/montage/txmath'
import { effectiveArrangement, lookKey } from '../../../shared/montage/effects'
import { isScheduled } from '../../../shared/montage/text'
import { insertedLabel } from '../../../shared/montage/scenes'
import { PANEL_NAME_MAX, panelShort, timelinePanelLabel } from '../../../shared/montage/panelName'
import { renamePanel } from '../store/panelNames'
import { editMix, editPanelSound } from '../store/mixer'

/** Lane-header mute/solo/lock/sync chips: ~18 px hit target (FIX-CE-sync-lock-review). */
const HDR_BTN_W = 18
const HDR_BTN_H = 18
import { addPanelNow, duplicatePanelNow, duplicateWhy, movePanelNow, removePanelNow } from '../store/panelStructure'
import { ICON_PATHS } from './icons'
import { addButtonState, describeRemove, moveButtonState, planRemove, removeButtonState } from '../../../shared/montage/panelStructure'
import { ConfirmDialog } from './JobsCleanup'
import { Storyboard } from './Storyboard'
import { buildOutline } from '../../../shared/storyboardOutline'
import { nextMatch, parseJump, sceneIndexAt, searchScenes } from '../../../shared/storyboard'
import { addSceneNextTo, moveScene, removeScene, setStretchFill, startStretch, stretchDrag, stretchFillOf, type StretchStart } from '../store/scenes'
import { STRETCH_FILLS, stretchLocked } from '../../../shared/montage/stretch'
import { edgeAt, expandable, itemAt, moveItem, moveText, splitText, trackRows, trimItem, trimText, visibleItems, visibleShows, type TrackEdit, type TrackItem, type TrackRow } from '../../../shared/montage/textTrack'
import { addTitle, duplicateTextById, editTextFields, focusTextItem, getTextItem, removeText, setText, splitTextAt, useTextItem } from '../store/texts'
import { overrideOccurrence } from '../../../shared/montage/text'
import type { TextScript } from '../../../shared/montage/model'
import { formatTime, type Timeline } from '../../../shared/timeline'
import { clipFillAlpha, kindTrackVar, readableInk, RULER_H, SECTION_H, sectionBands, TRACK_BAND_W, tickLabel, tickStepFor, trackSlotVar } from '../../../shared/timelineVisuals'
import { CUT, FILTER_LABELS, type AudioTrack, type FilterName, type MediaItem, type Project, type RenderSettings, type TransitionKind } from '../../../shared/types'
import { useActivePreview, usePreviewState } from '../preview/active'
import { TransportBar } from './TransportBar'
import { applyToRefs, cycleSelectedAlternates, cycleSelectedMusicAlternate, pickFinalSelected, duplicateSelected, effectFields, moveSelection, nudgeSelectedEdge, removeSelected, rippleDeleteSelected, selectFromPlayhead, setSelectedLength, slipDrag, splitAt, trimDrag } from '../store/clipEdits'
import { parseClipLength } from '../../../shared/montage/ripple'
import { getMusicSelection, placedMusic, removeSelectedMusic, selectMusic, splitMusicAt, trySplitSelectedMusicAt, trimMusicDrag, useMusicSelection } from '../store/music'
import * as store from '../store/project'
import { bounceBack, pieceLinkStatus, revertToOriginal, sendToMusicStudio, unlinkPiece } from '../store/handoff'
import { toggleCollapsed, useCollapsed } from '../store/sceneCollapse'
import { getTimelineView, patchTimelineView, useTimelineView } from '../store/timelineView'
import { patchCombinedAxis, useCombinedAxis } from '../store/combinedAxis'
import { registerCombinedLink, setCombinedPlayheadSeconds, videoSeekedLinked } from '../store/combinedPlayheadLink'
import { OverviewStrip } from './OverviewStrip'
import { MulticamBar } from './MulticamBar'
import { SequenceTabs } from './SequenceTabs'
import { Playhead } from '../ui/Playhead'
import { usePlayheadScrub } from '../ui/usePlayheadScrub'
import { HoverLine, InOutFlag, LoopRange, MarkerPin, TrimHandle } from '../ui/TimelineElements'
import { useMusicLoop, validLoop } from '../store/musicTransport'
import { Button } from '../ui/Button'
import { TIMELINE_EMPTY } from '../../../shared/emptyStates'
import { EmptyState } from './EmptyState'
import { clampLabelW, combinedGroupName, combinedLabelW, clampRowStep, LABEL_W_MAX, LABEL_W_MIN, ROW_STEP_MAX, ROW_STEP_MIN, stepForHeight, WAVEFORM_ZOOM_DEFAULT } from '../../../shared/timelineView'
import {
  createLaneMeterState,
  drawLaneHeaderMeter,
  stepWaveformZoom,
  tickLaneMeter,
  waveHalfHeight,
  type LaneMeterState
} from '../store/waveformMeters'
import { clipCount, collapsedHeader, collapsedSpans, liveIds, spanAt } from '../../../shared/sceneCollapse'
import { registerCommands, runCommand } from '../store/commands'
import { fitSoundtrackTarget } from '../store/fitToLength'
import { SoundtrackFitDialog } from './music/FitToLengthDialog'
import { applyProjectOps } from '../store/ops'
import { OPS_VERSION } from '../../../shared/oplayer/types'
import { lockRefusalForRefs } from '../../../shared/montage/laneLock'
import { effectiveCommands, localCommandForKey } from '../store/keymap'
import { platformOf } from '../store/menuItems'
import { clearSelection, getSelection, selectedRefs, onRevealInTimeline, setSelection, useSelection } from '../store/selection'
import { selectedCompound } from '../store/compoundNav'
import { addLayerFiles, selectLayer, setLayer, useLayerSelection } from '../store/layers'
import { layerRows, moveLayer, trimLayer, type LayerRow } from '../../../shared/montage/layerTrack'
import type { Layer } from '../../../shared/montage/model'
import { renameClips, renameMedia, renameMusicClip, renameTracks } from '../store/titles'
import { displayTitle, titleTip } from '../../../shared/titles'
import { nullSourceClipLabel } from '../../../shared/montage/credits'
import { ContextMenu, TitlePrompt } from './ContextMenu'
import { usePanelMenu } from './PanelMenu'
import { KeyframeLane } from './KeyframeLane'
import { addKeyForLastEdited } from '../store/keyframeEdits'
import { PasteAttributesDialog } from './PasteAttributesDialog'
import { copyAttributes, getCopied, openPasteDialog, usePasteDialog } from '../store/pasteAttributes'
import { addClipNoteMarker, addMarkerAt, clipNoteRow, clipNoteTagText, gotoMarker, isClipNoteMarker, jumpToMarker, moveMarker, removeMarker, setMarker } from '../store/markerEdits'
import { markerSnapPoints, markerTime, MARKER_COLORS, snapTime as snapToPoints, type Marker } from '../../../shared/montage/markers'
import { MarkersPanel } from './MarkersPanel'
import { ClipNoteEditor } from './notes/ClipNoteEditor'
import { applyDropScope, applySubclipDrop, resolveDragItems, resolveSubclipDrop } from '../store/panelDropScope'
import { draggedNow, droppedEffect, droppedItems, droppedSubclip, endDrag, isEffectDrag } from '../store/dragPayload'
import { useLibrary } from '../store/library'
import { lastDropScope, rememberDropScope } from '../store/panelMenu'
import { dropChoices, laneOf, SCOPE_LABEL, SCOPE_TIP } from '../../../shared/montage/panelScope'
import { panelAddRefusal } from '../../../shared/montage/panelAdd'
import { itemDuration } from '../../../shared/timeline'
import { sceneAt } from '../../../shared/montage/resolve'

const sepItem: MenuItem = { separator: true, label: '' }
import type { MenuItem } from './Menu'
import { BG_INTERVAL, BLEND_MODES, layerBlend, layerOpacity, withOverride, type BackgroundRule, type BgItemOverride } from '../../../shared/montage/background'
import { layerList, layerName, MAX_BG_LAYERS } from '../../../shared/montage/bgLayers'
import { areaLabel, normalizeArea, presetAreas, SPLIT_LABELS, SPLIT_PRESETS } from '../../../shared/montage/bgAreas'
import { bgAddMediaLayer, bgLayerOp, bgReset } from '../store/bgLayerEdit'
import { backgroundBand, bandBlockAt, bandIndexAfter, bgRulePicks, draggableBoundary, moveBoundary, type BandBlock } from '../../../shared/montage/bgBand'
import { focusBackground, pickBackgroundFiles, selectBgLayer, setBackground, useBgLayerSel, type BgTarget } from '../store/backgrounds'
import { isProtectedPath } from '../../../shared/library'
import { mediaUrl } from '../util'
import { openSection } from './PreviewPanels'
import { onProtectedThumbsForgotten, onThumbRefreshed } from './Thumb'
import { Toolbar, Popover, applyToolbarPrefs, moveToolbarItem, parseToolbarPrefs, type ToolbarItem, type ToolbarPrefs } from '../ui'
import { editKeyDecision, jumpMatchStatus, overviewStorageFlag, timelineHasSelection, timelineMusicOnlyHint } from './timelineViewComplexityHelpers'
import { commandById, commandCompactLabel } from '../../../shared/commands'
import type { TimelineBlock as Block, TimelineModel as Model, JoinMark, TextPress, TimelineDrag as Drag } from './timelineViewTypes'
import { computeTimelineBandLayout } from './timelineViewBandLayout'
import { resolveTimelineHover } from './timelineViewHover'
import { handleTimelinePointerDown } from './timelineViewPointerDown'
import { jlDrag } from '../store/jlCuts'
import { hasJL, jlOf, jlRefusal } from '../../../shared/montage/jl'
import { readMusic } from '../../../shared/music/model'
import { DAW_ADD_TRACK_CHOICES, runDawAddTrack } from '../store/musicAddTrack'
import { combinedVideoPaneHeight } from '../../../shared/combinedTimelineLayout'
import { applyTimelinePointerDrag } from './timelineViewPointerMove'
import {
  cancelPointEditPreview,
  clearProgramMarks,
  commitPointEdit,
  drawPointEditGhost,
  endPointEditDrag,
  getPointEditGhost,
  isPointEditDrag,
  onPointEditUi,
  previewGhostAt,
  readPointEditDrag,
  setPointEditGhost,
  setProgramIn,
  setProgramOut
} from './pointEditUi'

/** Edit-tool ids that act on the selection: shown in the selection toolbar only while something is selected. */
const SELECTION_TOOLS = new Set(['duplicate', 'remove', 'ripple', 'select-matching'])
const TOOLBAR_PREFS_KEY = 'mm.toolbar.timeline.default'
import { ADD_ROW_H, GROUP_HEADER_H, GROUP_SUMMARY_H, bottomLayout, mergeSpans, clipJumpTime, fillRowHeight, panelSpace, stepRowHeight, ROW_DENSITIES, ROW_H_MAX, ROW_H_MIN, type RowDensity } from '../../../shared/timelineLayout'
import { hoverController } from '../hover/hoverPreview'
import { canScrub, clipHoverFrame, scrubBackgroundX } from '../../../shared/hoverScrub'
import { canvasSize,MAX_TILES_PER_FRAME, planRow, STRIP_FRAMES, stripFrame, ThumbQueue, VISUAL_SIZES, type VisualSize } from '../../../shared/timelineVisual'

interface SceneInfo {
  id: string
  label: string
  start: number
  duration: number
  layout: string
}

interface Props {
  project: Project
  timeline: Timeline
  /** Clips can be selected, moved, trimmed and split (Advanced Mode). */
  editable: boolean
  /** Scene row labels (Advanced Mode). */
  scenes?: SceneInfo[]
  selectedScenes?: string[]
  onSelectScenes?: (ids: string[]) => void
  /** Offered for automatic layouts: new layouts for the selected scenes only. */
  onRegenerateScenes?: (ids: string[]) => void
  /** "+" on the Music group: opens the Library music picker (the editor's own command). */
  onAddMusic?: () => void
  /** The Storyboard outline was opened: the host may grow the pane to at least this many pixels. */
  onWantHeight?: (px: number) => void
  /** Combined Studio: publish zoom and scroll to the music rows below (`store/combinedAxis`) and follow their zoom/scroll. */
  linkAxis?: boolean
  /** The docked Preview (or the studio bar) already shows the transport: one transport per studio, so the toolbar omits its own. */
  hideTransport?: boolean
  /** Combined Studio with song tracks drawn below: the montage Music group is hidden (same audio, no duplicate rows). */
  songLanes?: boolean
  /** Why a media item can't be used (missing, locked); items dropped on a panel row are checked with it. */
  mediaProblem?: (m: MediaItem) => string | null
}

const NO_ROWS: number[] = []
const SCENE_H = 18
const MUSIC_H = 28
/** Text band (spec §19): row height, rows shown before it scrolls, bar colour. */
const TEXT_H = 22
const COMBINED_ROW_H = 34
const TEXT_ROWS = 5
const TEXT_COLOR = '#e0a030' // design-check-allow: timeline text-bar canvas colour
/** Overlays band (plan §5.2, B10): rows shown before it scrolls, bar colour (rows are `TEXT_H` high). */
const OV_ROWS = 3
const OV_COLOR = '#4aa8d8' // design-check-allow: timeline overlay-bar canvas colour
/** Backgrounds group (plan §5.1, F5b): one row per layer, `BG_H` high or `BG_BIG` when its layer is expanded (thumbnails). */
const BG_H = 18
const BG_BIG = 34
/** `expanded` entry of an expanded background layer (the view state keeps it with the other expanded rows). */
const bgKey = (k: number): string => `bg:${k}`
const BG_FILTERS = (Object.keys(FILTER_LABELS) as FilterName[]).filter((f) => f !== 'none')
const EDGE_PX = 6
/** Height of the J/L sound strip at the bottom of a clip, px. */
const JL_BAND_PX = 5
const SNAP_PX = 8
const DRAG_PX = 4
const KIND_COLOR: Record<string, string> = { image: kindTrackVar('image'), gif: kindTrackVar('gif'), video: kindTrackVar('video') }

/** `text` shortened with an ellipsis to fit `maxW` pixels in the context's current font. */
function fitText(c: CanvasRenderingContext2D, text: string, maxW: number): string {
  if (c.measureText(text).width <= maxW) return text
  let s = text
  while (s.length > 1 && c.measureText(`${s}…`).width > maxW) s = s.slice(0, -1)
  return `${s}…`
}

const joinLabel = (kind: TransitionKind, frames: number, fps: number): string => `${TRANSITION_LABELS[kind]} ${(frames / fps).toFixed(2)} s`

function buildModel(a: Arrangement, media: Map<string, MediaItem>, s: RenderSettings): Model {
  // Row i is panel number i (a scene with a deleted panel has nothing in that row).
  const rowCount = Math.max(1, ...a.scenes.flatMap((sc) => [sc.panels.length, ...sc.panels.map((p) => p.index + 1)]))
  const rows: Block[][] = Array.from({ length: rowCount }, () => [])
  const shorts: Model['shorts'] = []
  const overs: Model['overs'] = []
  const mirrors = new Set<number>()
  const joins: JoinMark[] = []
  const fps = s.fps
  const sj = sceneJoins(a, fps, CUT)
  for (const j of sj.joins) {
    joins.push({ row: -1, at: j.at / fps, from: (j.at - j.before) / fps, to: (j.at + j.after) / fps, label: joinLabel(j.kind, j.before + j.after, fps), short: false, scene: a.scenes[j.index].id })
  }
  for (const i of sj.short) {
    joins.push({ row: -1, at: a.scenes[i].start, from: a.scenes[i].start, to: a.scenes[i].start, label: 'Scene too short for the transition: it cuts instead', short: true, scene: a.scenes[i].id })
  }
  a.scenes.forEach((scene, si) => {
    for (const p of scene.panels) {
      const src = sourcePanel(scene, p)
      const mirror = p.mirrorOf !== null
      if (mirror && a.scenes.length === 1) mirrors.add(p.index)
      const from = p.offset
      const to = p.offset + scene.duration
      const lj = laneJoins(src.clips, fps, CUT)
      const inScene = (t: number): boolean => t > from + 1e-9 && t < to - 1e-9
      const into = (i: number): string | undefined => (mirror ? undefined : `${scene.id}/${p.id}/${src.clips[i].id}`)
      for (const j of lj.joins) {
        const t = j.at / fps
        if (!inScene(t)) continue
        const at = scene.start + t - from
        joins.push({ row: p.index, at, from: at - j.before / fps, to: at + j.after / fps, label: joinLabel(j.kind, j.before + j.after, fps), short: false, select: into(j.index) })
      }
      for (const i of lj.short) {
        const t = src.clips[i].start
        if (!inScene(t)) continue
        const at = scene.start + t - from
        joins.push({ row: p.index, at, from: at, to: at, label: 'Too short for the transition: plays as a cut', short: true, select: into(i) })
      }
      let end = 0
      for (const c of src.clips) {
        end = c.start + c.duration
        if (end <= from + 1e-9) continue
        if (c.start >= to - 1e-9) break
        const x0 = scene.start + Math.max(c.start, from) - from
        const x1 = scene.start + Math.min(end, to) - from
        rows[p.index].push({
          key: mirror ? `m:${scene.id}/${p.id}/${c.id}` : `${scene.id}/${p.id}/${c.id}`,
          ref: mirror ? null : { scene: scene.id, panel: p.id, clip: c.id },
          row: p.index,
          scene: si,
          x0,
          x1,
          holdAt: Math.max(x0, scene.start + end - c.hold - from),
          clip: c,
          item: c.sourceId ? media.get(c.sourceId) : undefined,
          cut: end > to + 1e-9,
          early: c.start < from - 1e-9,
          ...(opacityOf(p) < 1 ? { opacity: opacityOf(p) } : {})
        })
      }
      const fit = laneFit(scene, src)
      if (fit.short > 1e-6) shorts.push({ row: p.index, from: scene.start + scene.duration - fit.short, to: scene.start + scene.duration })
      if (fit.over > 1e-6) overs.push({ row: p.index, at: scene.start + scene.duration, hidden: src.clips.filter((c) => c.start >= to - 1e-9).length })
    }
  })
  joins.sort((x, y) => x.at - y.at)
  return { rows, rowCount, shorts, overs, mirrors, joins }
}

/** Waveform peaks per audio file (100 a second), fetched once. */
const peaks = new Map<string, Uint8Array | null | 'loading'>()
function peaksFor(path: string, ready: () => void): Uint8Array | null {
  const p = peaks.get(path)
  if (p === undefined) {
    peaks.set(path, 'loading')
    void window.api.preview
      .waveform(path)
      .then((w) => peaks.set(path, w ? new Uint8Array(w) : null))
      .catch(() => peaks.set(path, null))
      .finally(ready)
    return null
  }
  return p === 'loading' ? null : p
}

/** Per-lane peak/RMS hold (display only; from preview.waveform — never starts the audio service). */
const laneMeters = new Map<string, LaneMeterState>()
const laneMeterOf = (id: string): LaneMeterState => {
  let s = laneMeters.get(id)
  if (!s) {
    s = createLaneMeterState()
    laneMeters.set(id, s)
  }
  return s
}
/** Wide enough to read at the default Music/panel header height (UIREVIEW-CE-waveform-meters #1). */
const METER_W = 12
/** Last Music-lane meter sample + max waveform half-height (harness reads these; untainted probe canvas). */
let lastMusicMeterPeak = 0
let lastMusicMeterRms = 0
let lastMusicWaveHalfMax = 0
const reduceMotionOn = (): boolean =>
  typeof document !== 'undefined' &&
  (document.documentElement.dataset['reduceMotion'] === 'true' ||
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
const meterColors = (col: Record<string, string>): { track: string; peak: string; rms: string; clip: string } => ({
  track: withAlpha(col.muted, 0.45),
  peak: col.accent,
  rms: withAlpha(col.accent, 0.7),
  clip: col.danger
})
const isLightTheme = (): boolean =>
  typeof document !== 'undefined' && document.documentElement.dataset['theme'] === 'light'

/** First block in a row whose end is after `t`. */
function firstAfter(row: Block[], t: number): number {
  let lo = 0
  let hi = row.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (row[mid].x1 <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}

function blockAt(row: Block[] | undefined, t: number): Block | null {
  if (!row) return null
  const i = firstAfter(row, t)
  return i < row.length && row[i].x0 <= t ? row[i] : null
}

let dragIds = 0

function timelineCanvasGroupHdr(
  c: CanvasRenderingContext2D,
  col: Record<string, string>,
  labelW: number,
  editable: boolean,
  linkAxis: boolean,
  y: number,
  open: boolean,
  label: string,
  count: number
): void {
  if (count === 0) return
  c.fillStyle = col.panel2
  c.fillRect(0, y, labelW, GROUP_HEADER_H - 1)
  c.fillStyle = col.text
  c.font = '600 11px system-ui, sans-serif'
  c.textBaseline = 'middle'
  // Purpose taxonomy (owner): Video / Overlays / Titles / Audio (video sound); Combined still uses combinedGroupName for Text→Titles.
  const shown = linkAxis && label === 'Text' ? combinedGroupName(label) : label
  c.fillText(`${open ? '▾' : '▸'}  ${shown} · ${count}`, 5, y + GROUP_HEADER_H / 2)
  if (editable) {
    c.textAlign = 'right'
    c.fillText('+', labelW - 8, y + GROUP_HEADER_H / 2)
    c.textAlign = 'left'
  }
}

function timelineCanvasGroupSummary(
  c: CanvasRenderingContext2D,
  col: Record<string, string>,
  labelW: number,
  g: { w: number },
  X: (t: number) => number,
  t0: number,
  t1: number,
  y: number,
  h: number,
  sp: { from: number; to: number }[]
): void {
  c.fillStyle = col.bg
  c.fillRect(labelW, y, g.w - labelW, h)
  c.fillStyle = col.accent
  for (const s of mergeSpans(sp)) {
    if (s.to < t0 || s.from > t1) continue
    const x0 = Math.max(labelW, X(s.from))
    c.fillRect(x0, y + 2, Math.max(1, Math.min(g.w, X(s.to)) - x0), h - 4)
  }
}

type TimelineTitleAsk = (heading: string, value: string, placeholder: string, hint: string, onApply: (text: string) => void) => void

function buildTimelineMusicContextMenuItems(
  piece: MusicClip,
  track: AudioTrack,
  editable: boolean,
  ask: TimelineTitleAsk,
  setPanelNote: (msg: string) => void,
  fitProject: Project
): MenuItem[] {
  const items: MenuItem[] = []
  if (editable)
    items.push({
      label: 'Title this piece of music…',
      onSelect: () => ask('Title of this piece of music', piece.title ?? '', displayTitle(track), `Only this piece. File: ${track.name}`, (t) => renameMusicClip(piece.id, t))
    })
  items.push({
    label: `Rename “${displayTitle(track)}” in this project…`,
    onSelect: () => ask('Title of the track', track.title ?? '', track.name, `Shown wherever the track is used. The file keeps its name (${track.name}).`, (t) => renameTracks(new Map([[track.id, t]])))
  })
  if (editable && piece.title) items.push({ label: 'Clear this piece’s title', onSelect: () => renameMusicClip(piece.id, '') })
  if (!editable) return items
  const report = (msg: string): void => {
    if (msg) setPanelNote(msg)
  }
  const linked = pieceLinkStatus(piece.id)
  if (linked === 'none') items.push({ label: 'Edit audio in Music Studio', onSelect: () => report(sendToMusicStudio(piece.id)) })
  else {
    const note = linked === 'missing' ? ' (linked track missing)' : linked === 'stale' ? ' (changed since last bounce)' : ''
    items.push({ label: `Use edited audio from Music Studio${note}`, disabled: linked === 'missing', onSelect: () => void bounceBack(piece.id).then(report) })
    if (piece.link?.bouncedSourceId) items.push({ label: 'Back to the original audio', onSelect: () => report(revertToOriginal(piece.id)) })
    items.push({ label: 'Open source in Music Studio', disabled: linked === 'missing', onSelect: () => window.dispatchEvent(new CustomEvent('mm:open-studio', { detail: 'music' })) })
    items.push({ label: 'Unlink from Music Studio', onSelect: () => unlinkPiece(piece.id) })
  }
  // R14 Fit to length: disabled with the reason (e.g. several songs) in its tooltip.
  const fit = fitSoundtrackTarget(fitProject)
  items.push({
    label: 'Fit music to video…',
    disabled: 'reason' in fit,
    title: 'reason' in fit ? fit.reason : 'Make the song end with the video by cutting or repeating whole phrases',
    onSelect: () => runCommand('timeline.fitMusicToVideo')
  })
  return items
}

function buildTimelineSceneStripContextMenuItems(
  s: Scene,
  a: Arrangement,
  idx: number,
  editable: boolean,
  isCollapsed: boolean,
  roll: boolean,
  fill: StretchFill,
  toggleCollapse: () => void,
  toggleRoll: () => void
): MenuItem[] {
  const collapseItem: MenuItem = {
    label: isCollapsed ? 'Expand this scene' : 'Collapse this scene',
    title: 'Shows the scene as one header on the timeline rows; the project is not changed',
    onSelect: toggleCollapse
  }
  if (!editable) return [collapseItem]
  const items: MenuItem[] = [
    collapseItem,
    { separator: true, label: '' },
    { label: 'Add scene before', onSelect: () => addSceneNextTo(idx, false) },
    { label: 'Add scene after', onSelect: () => addSceneNextTo(idx, true) }
  ]
  if (s.card && a.scenes.some((x) => !x.card)) items.push({ separator: true, label: '' }, { label: `Remove this ${insertedLabel(s).toLowerCase()}`, onSelect: () => removeScene(s.id) })
  items.push(
    { separator: true, label: '' },
    { label: `${roll ? '✓ ' : ''}Scene edges roll (Alt flips while dragging)`, title: 'Dragging a scene end changes the next scene instead of moving everything after it', onSelect: toggleRoll },
    { label: 'When a scene gets longer:', disabled: true, title: 'What panels show once their clips run out in a stretched scene' },
    ...STRETCH_FILLS.map((f) => ({ label: `${f.value === fill ? '✓ ' : '   '}${f.label}`, onSelect: () => setStretchFill(f.value) }))
  )
  return items
}

/** Group / Ungroup / Open compound entries for the selected clips (the same commands as Ctrl K). */
function compoundMenuItems(refs: ClipRef[]): MenuItem[] {
  const compound = selectedCompound(store.getState().project, refs)
  const entry = (id: string, disabled: boolean): MenuItem => ({ label: commandById(id)?.label ?? id, title: commandById(id)?.description, disabled, onSelect: () => void runCommand(id) })
  const items: MenuItem[] = [entry('timeline.groupCompound', refs.length < 2)]
  if (compound) items.push(entry('timeline.ungroupCompound', false), entry('timeline.openCompound', false))
  items.push({ separator: true, label: '' })
  return items
}

function buildTimelineClipContextMenuItems(
  refs: ClipRef[],
  item: MediaItem,
  block: Block,
  editable: boolean,
  fps: number,
  same: boolean,
  own: string[],
  ask: TimelineTitleAsk,
  panelMenuLabel: string,
  openPanelMenu: () => void,
  acts: {
    setPanelNote: (msg: string) => void
    selectMatching: (mode: 'source') => void
    copyAttrs: () => void
    pasteAttrs: () => void
    hasCopied: boolean
    setSelectedLength: (s: number) => void
    removeSelected: () => void
    rippleDeleteSelected: () => void
    toggleDisable: () => void
  }
): MenuItem[] {
  const items: MenuItem[] = []
  if (refs.length)
    items.push({
      label: refs.length === 1 ? 'Title this clip…' : `Title the ${refs.length.toLocaleString()} selected clips…`,
      onSelect: () =>
        ask(
          refs.length === 1 ? 'Title of this clip' : `Title of ${refs.length.toLocaleString()} clips`,
          same ? own[0] : '',
          displayTitle(item),
          `Only ${refs.length === 1 ? 'this use' : 'these uses'} of the file. File: ${item.name}`,
          (t) => renameClips(refs, t)
        )
    })
  items.push({
    label: `Rename “${displayTitle(item)}” in this project…`,
    onSelect: () => ask('Title of the file', item.title ?? '', item.name, `Shown wherever the file is used. The file keeps its name (${item.name}).`, (t) => renameMedia(new Map([[item.id, t]])))
  })
  if (own.some(Boolean)) items.push({ label: refs.length === 1 ? 'Clear this clip’s title' : 'Clear these clips’ titles', onSelect: () => renameClips(refs, '') })
  if (editable && block.ref) items.push({ separator: true, label: '' }, { label: 'Select every use of this file', onSelect: () => acts.selectMatching('source') })
  if (editable && refs.length)
    items.push(
      { separator: true, label: '' },
      {
        label: 'Set length…',
        title: 'An exact length: seconds (2.5), frames (75f) or minutes:seconds (1:02.5)',
        onSelect: () =>
          ask('Clip length', '', 'e.g. 2.5, 75f or 1:02.5', `Applies to ${refs.length === 1 ? 'this clip' : `${refs.length.toLocaleString()} clips`}, in whole frames at ${fps} fps.`, (text) => {
            const len = parseClipLength(text, fps)
            if (len === null) acts.setPanelNote('Not a length. Try 2.5, 75f or 1:02.5.')
            else acts.setSelectedLength(len)
          })
      },
      {
        label: commandById('combined.cutToBeat')?.label ?? 'Cut to beat…',
        title: commandById('combined.cutToBeat')?.description ?? 'Move existing cuts onto the song beats (one undo step)',
        onSelect: () => void runCommand('combined.cutToBeat')
      },
      { separator: true, label: '' },
      { label: 'Copy Attributes', title: 'Remember this clip’s settings to paste onto other clips (Ctrl+Alt+C)', shortcut: 'Ctrl+Alt+C', disabled: refs.length !== 1, onSelect: () => acts.copyAttrs() },
      { label: 'Paste Attributes…', title: 'Choose which copied attributes to apply to the selected clips (Ctrl+Alt+V)', shortcut: 'Ctrl+Alt+V', disabled: !acts.hasCopied, onSelect: () => acts.pasteAttrs() },
      {
        label: refs.every((r) => locate(store.getState().project.arrangement, r)?.clip.disabled === true)
          ? refs.length === 1
            ? 'Enable clip'
            : 'Enable clips'
          : refs.length === 1
            ? 'Disable clip'
            : 'Disable clips',
        title: 'Keep the clip on the timeline but hide it from preview and export (V). Duration stays.',
        shortcut: 'V',
        onSelect: () => acts.toggleDisable()
      },
      { separator: true, label: '' },
      ...compoundMenuItems(refs),
      {
        label: commandById('timeline.delete')?.label ?? 'Lift',
        title: commandById('timeline.delete')?.description ?? 'Lift the clip(s) and leave a gap (Delete)',
        shortcut: 'Delete',
        onSelect: () => acts.removeSelected()
      },
      {
        label: commandById('timeline.rippleDelete')?.label ?? 'Extract',
        title: commandById('timeline.rippleDelete')?.description ?? 'Extract the clip(s) and close the gap (Shift+Delete)',
        shortcut: 'Shift+Delete',
        onSelect: () => acts.rippleDeleteSelected()
      }
    )
  if (block.ref)
    items.push({ separator: true, label: '' }, { label: panelMenuLabel, onSelect: openPanelMenu })
  return items
}


/**
 * The montage timeline: one row per panel, scenes side by side. Drawn on one canvas, so only the
 * clips in view cost anything; a native scroll area handles zoom and scrolling.
 */
/** Heights of the bands above the panel rows: sections + ruler, scene strip, the Backgrounds group. */
function topBands(o: { linkAxis: boolean; sectionCount: number; showScenes: boolean; bgListEmpty: boolean; scenes: Arrangement['scenes']; bgOpen: boolean; bgTotal: number }): {
  secH: number; rulerH: number; bgHdrY: number; emptyBg: boolean; bgY: number; bgBodyH: number
} {
  const secH = o.sectionCount && !o.linkAxis ? SECTION_H : 0
  const rulerH = o.linkAxis ? 0 : RULER_H + secH
  const bgHdrY = rulerH + (o.showScenes ? SCENE_H : 0)
  const emptyBg = o.bgListEmpty && o.scenes.every((s) => layerList(s.effects?.background).length === 0)
  const bgY = bgHdrY + (emptyBg ? 0 : GROUP_HEADER_H)
  const bgBodyH = emptyBg ? 0 : o.bgOpen ? o.bgTotal : GROUP_SUMMARY_H
  return { secH, rulerH, bgHdrY, emptyBg, bgY, bgBodyH }
}

/** Overview strip preference (local storage; default on). */
function loadOverviewOn(): boolean {
  try {
    return localStorage.getItem('mm.timelineOverview') !== '0'
  } catch {
    return true
  }
}

function loadToolPrefs(): ToolbarPrefs {
  try {
    return parseToolbarPrefs(localStorage.getItem(TOOLBAR_PREFS_KEY))
  } catch {
    return parseToolbarPrefs(null)
  }
}

function saveToolPrefs(p: ToolbarPrefs): void {
  try {
    localStorage.setItem(TOOLBAR_PREFS_KEY, JSON.stringify(p))
  } catch {
    /* preference only */
  }
}

/** Clears a transient note after `ms`. */
function useClearAfter(note: string | null, clear: (v: null) => void, ms: number): void {
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => clear(null), ms)
    return () => clearTimeout(t)
  }, [note, clear, ms])
}

export function TimelineView({ project, timeline, editable, scenes, selectedScenes = [], onSelectScenes, onRegenerateScenes, onAddMusic, onWantHeight, mediaProblem, linkAxis = false, songLanes = false, hideTransport = false }: Props): React.JSX.Element {
  // Effects resolved (memoized): blocks show each clip's own filter and transition.
  const a = effectiveArrangement(project)
  const fps = project.render.fps
  const media = useMemo(() => new Map(project.media.map((m) => [m.id, m])), [project.media])
  const model = useMemo(() => buildModel(a, media, project.render), [a, media, project.render])
  const music = useMemo(() => placedMusic(project), [project])
  const musicSel = useMusicSelection()
  const textSel = useLayerSelection()
  // View state shared with the detached window and kept per project (zoom, scroll, rows, sizes): `store/timelineView`.
  const tv = useTimelineView()
  const expanded = useMemo<ReadonlySet<string>>(() => new Set(tv.expanded), [tv.expanded])
  const setExpanded = (f: (s: ReadonlySet<string>) => ReadonlySet<string>): void => patchTimelineView({ expanded: [...f(new Set(getTimelineView().expanded))] })
  const LABEL_W = linkAxis ? combinedLabelW(tv.labelW) : clampLabelW(tv.labelW)
  // Worked out from the texts' rules, never stored (only the visible part is drawn).
  const textRows = useMemo(() => trackRows(a, fps, expanded), [a, fps, expanded])
  const textById = useMemo(() => new Map((a.texts ?? []).map((t) => [t.id, t])), [a.texts])
  const textScroll = useRef(0)
  const focusItem = useTextItem()
  /** The last press was in the text band: S and Delete act on the selected text. */
  const textFocus = useRef(false)
  const selection = useSelection()
  const engine = useActivePreview()
  const preview = usePreviewState()
  const [snap, setSnap] = useState(true)
  const axis = useCombinedAxis()
  const zoom = linkAxis && axis.zoom !== null ? axis.zoom : tv.zoom
  const setZoom = (z: number | null): void => {
    patchTimelineView({ zoom: z })
    if (linkAxis) patchCombinedAxis({ zoom: z })
  }
  /** Visual mode (spec 30): taller rows with thumbnails and filmstrips; null is the compact timeline. */
  const [visual, setVisual] = useState<VisualSize | null>(editable ? 'medium' : null) // Advanced opens with larger thumbnails/filmstrips (VideoEditorV5.png); the selector can still turn them off
  const [storyboard, setStoryboard] = useState(false)
  /** Panel rows the person collapsed (hidden) and the row-height step (spec 30); both are per view, not saved. */
  const hiddenRows = useMemo<ReadonlySet<number>>(() => new Set(tv.hiddenRows), [tv.hiddenRows])
  const setHiddenRows = (f: ReadonlySet<number> | ((h: ReadonlySet<number>) => ReadonlySet<number>)): void =>
    patchTimelineView({ hiddenRows: [...(typeof f === 'function' ? f(new Set(getTimelineView().hiddenRows)) : f)] })
  const rowStep = tv.rowStep
  const setRowStep = (f: number | ((n: number) => number)): void => patchTimelineView({ rowStep: clampRowStep(typeof f === 'function' ? f(getTimelineView().rowStep) : f) })
  const density = tv.density
  const setDensity = (d: RowDensity): void => patchTimelineView({ density: d })
  /** Collapsed scenes (spec 30): view state per project, outside the project and undo. Time axis unchanged. */
  const filePath = store.useProjectState().filePath
  const collapsedIds = useCollapsed(filePath)
  const spans = useMemo(() => collapsedSpans(a.scenes, liveIds(a.scenes, collapsedIds)), [a.scenes, collapsedIds])
  const spansRef = useRef(spans)
  spansRef.current = spans
  const setSceneCollapsed = (ids: string[], collapse: boolean): void => {
    toggleCollapsed(filePath, ids, collapse)
    requestDraw()
  }
  const [jumpQ, setJumpQ] = useState('')
  const [jumpFound, setJumpFound] = useState<{ q: string; matches: number[]; at: number } | null>(null)
  const [view, setView] = useState({ w: 0, h: 0 })
  /** Horizontal scroll, for the keyframe lane below the canvas (K2). */
  const [scrollX, setScrollX] = useState(0)
  const [scrollY, setScrollY] = useState(0)
  const musicLoop = useMusicLoop()
  const mkLayer = useRef<HTMLDivElement>(null)
  /** Overview strip above the timeline: view preference only (local storage), hideable. */
  const [overviewOn, setOverviewOn] = useState(loadOverviewOn)
  /** Which edit tools show and in what order: a view preference (local storage), never project data. */
  const [toolPrefs, setToolPrefsState] = useState<ToolbarPrefs>(loadToolPrefs)
  const setToolPrefs = (p: ToolbarPrefs): void => {
    setToolPrefsState(p)
    saveToolPrefs(p)
  }
  const [confirmRebuild, setConfirmRebuild] = useState(false)
  const [panelNote, setPanelNote] = useState<string | null>(null)
  /** Keyboard focus on a lane-header lock/sync chip (canvas; Tab while the timeline has focus). */
  const [laneChipFocus, setLaneChipFocus] = useState<{ row: number; kind: 'lock' | 'sync' } | null>(null)
  const laneChipFocusRef = useRef(laneChipFocus)
  laneChipFocusRef.current = laneChipFocus
  const setLaneChipFocusNowRef = useRef<(next: { row: number; kind: 'lock' | 'sync' } | null) => void>(() => {})
  const [removeAsk, setRemoveAsk] = useState<number | null>(null)
  useClearAfter(panelNote, setPanelNote, 5000)
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const [fitOpen, setFitOpen] = useState(false)
  const [markersOpen, setMarkersOpen] = useState(false)
  // FIX-NOTES-timeline-review: id of the clip-note marker whose inline editor is open.
  const [clipNoteEdit, setClipNoteEdit] = useState<string | null>(null)
  const pasteOpen = usePasteDialog()
  const [blade, setBlade] = useState(false)
  const panelMenu = usePanelMenu(editable)
  const [prompt, setPrompt] = useState<Omit<React.ComponentProps<typeof TitlePrompt>, 'onClose'> | null>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  /** Untainted Music-lane meter probe for harness asserts (mirrors the header meter; no media images). */
  const meterProbe = useRef<HTMLCanvasElement>(null)
  const drag = useRef<Drag | null>(null)
  const pendingScroll = useRef<number | null>(null)
  const playhead = useRef(0)
  const phHost = useRef<HTMLDivElement>(null)
  const hoverHost = useRef<HTMLDivElement>(null)
  const scrubBox = useRef<HTMLDivElement>(null)
  const frame = useRef(0)

  const showScenes = a.scenes.length > 1
  // Backgrounds band under the scene strip: resolved items, joins and covered ranges (plan §5.1).
  const bgBand = useMemo(() => backgroundBand(a, project.render, project.panels, media), [a, project.render, project.panels, media])
  const extra = useMemo(() => new Map((project.layerMedia ?? []).map((m) => [m.id, m])), [project.layerMedia])
  // The Backgrounds group folds with the other groups (shared view state, so a detached Timeline agrees).
  const bgOpen = !tv.collapsedGroups.includes('backgrounds')
  /** The montage's layers, bottom first; scenes with a background of their own add rows if they stack more. */
  const bgList = useMemo(() => layerList(project.render.effects?.background), [project.render.effects?.background])
  const bgCount = Math.max(1, bgList.length, bgBand.rows.length, ...a.scenes.map((s) => layerList(s.effects?.background).length))
  /** Layer shown at row `d` from the top (the top layer first, like an editor's layer list). */
  const bgLayerOfRow = (d: number): number => bgCount - 1 - d
  const bgRowH = (k: number): number => (tv.expanded.includes(bgKey(k)) ? BG_BIG : BG_H)
  /** Top of each layer's row (index = layer), relative to the group body. */
  const bgRowTops = useMemo(() => {
    const tops: number[] = []
    let y = 0
    for (let d = 0; d < bgCount; d++) {
      const k = bgCount - 1 - d
      tops[k] = y
      y += tv.expanded.includes(bgKey(k)) ? BG_BIG : BG_H
    }
    return { tops, total: y }
  }, [bgCount, tv.expanded])
  /** Scene edge drags roll (the next scene gives up or takes the time) instead of rippling; Alt flips it for one drag. */
  const [roll, setRoll] = useState(false)
  /** Selected background item: `scope|unit`. */
  const [bgSel, setBgSel] = useState<string | null>(null)
  /** Selected background layer (its label is highlighted; the Properties card shows it). */
  const bgLayerSel = useBgLayerSel()
  // Backgrounds group: header, then a row per layer (open) or one summary strip (folded).
  // Section strip (named range markers) above the time ruler; the ruler grows by its height only when sections exist.
  const sections = useMemo(() => sectionBands(a.markers, a.duration), [a.markers, a.duration])
  // Combined Studio (linkAxis): the bar ruler and SONG SECTIONS row of the music band below are the only ruler, so none is drawn here.
  // An empty Backgrounds group is not drawn either; "+ Add track" offers a layer instead.
  const { secH, rulerH, bgHdrY, emptyBg, bgY, bgBodyH } = topBands({ linkAxis, sectionCount: sections.length, showScenes, bgListEmpty: bgList.length === 0, scenes: a.scenes, bgOpen, bgTotal: bgRowTops.total })
  // Panels group header (arrow, name, count) sits under the backgrounds group; `headerH` is where the rows start.
  const panelsHdrY = bgY + bgBodyH
  const headerH = panelsHdrY + GROUP_HEADER_H
  const panelsOpen = !tv.collapsedGroups.includes('panels')
  // Visible panel rows: collapsed ones are left out; `shownRows[p]` is the panel row drawn at position p.
  const shownRows = useMemo(() => {
    const out: number[] = []
    for (let r = 0; r < model.rowCount; r++) if (!hiddenRows.has(r)) out.push(r)
    return out.length ? out : [0]
  }, [model.rowCount, hiddenRows])
  // The rows actually laid out: none while the Panels (Video) group is folded — header line only (no summary strip).
  const rowList = panelsOpen ? shownRows : NO_ROWS
  const posOf = useMemo(() => new Map(shownRows.map((r, p) => [r, p])), [shownRows])
  // Rows share the space under the header (the bottom bands keep a fixed minimum); with many rows the readable
  // minimum wins and the panel group scrolls. Visual mode keeps its fixed sizes.
  const baseRowH = visual
    ? VISUAL_SIZES[visual]
    : linkAxis
      ? COMBINED_ROW_H // Combined: Main filmstrip lane >= 34 px; the pane scrolls instead of squeezing it
      : fillRowHeight(shownRows.length, panelSpace(view.h, headerH, 3 * GROUP_HEADER_H + MUSIC_H + 4 + TEXT_H), density)
  const rowH = stepRowHeight(baseRowH, rowStep)
  // Overlays band (plan §5.2): one row per overlay layer, between the music and the texts.
  const ovRows = useMemo(() => layerRows(project, a, fps), [project, a, fps])
  const layerById = useMemo(() => new Map((a.layers ?? []).map((l) => [l.id, l])), [a.layers])
  const ovScroll = useRef(0)
  // As many text rows as fit beside the ruler, the scenes and two panel rows (at least one; the band scrolls).
  // Never negative: before the first layout `view.h` is 0.
  // Music, Overlays and Text are groups with a header (arrow, count, "+") each; folded (view only, nothing reaches the
  // export) they show a one-line summary of the time they occupy instead of their rows.
  const musicOpen = !tv.collapsedGroups.includes('music')
  const ovOpen = !tv.collapsedGroups.includes('overlays')
  const textOpen = !tv.collapsedGroups.includes('text')
  // Empty Music/Overlays/Text groups are not drawn; one "+ Add track" row at the bottom adds to any of them.
  // Combined with song lanes below: the montage Music group is the same audio as those lanes, so it is not drawn twice (view only).
  const bandLayout = computeTimelineBandLayout({
    viewH: view.h,
    headerH,
    shownRowCount: shownRows.length,
    rowH,
    textRowCount: textRows.length,
    ovRowCount: ovRows.length,
    musicCount: music.length,
    musicOpen,
    ovOpen,
    textOpen,
    songLanes,
    editable
  })
  const emptyGroup = bandLayout.emptyGroup
  const anyEmptyGroup = emptyBg || bandLayout.anyEmptyGroup
  const addRowH = bandLayout.addRowH
  const musicBodyH = bandLayout.musicBodyH
  const ovShown = bandLayout.ovShown
  const ovH = bandLayout.ovH
  const bandRows = bandLayout.bandRows
  const bandH = bandLayout.bandH
  const bottomH = bandLayout.bottomH
  /** Music, the overlays and the text group stay at the bottom while the panel rows scroll. */
  const bl = (h: number): ReturnType<typeof bottomLayout> => bottomLayout(h, { music: musicBodyH, overlays: ovH, text: bandH }, emptyGroup, addRowH)
  const band = useRef({ rows: 0, shown: 0, bandH: 0, ovRows: 0, ovShown: 0, ovH: 0 })
  band.current = { rows: textOpen ? textRows.length : 0, shown: bandRows, bandH, ovRows: ovOpen ? ovRows.length : 0, ovShown, ovH }
  const musicEnd = music.reduce((n, m) => Math.max(n, m.start + m.clip.duration), 0)
  // A trim must not rescale the timeline under the pointer, so the length holds until the drag ends.
  const holdLength = useRef(0)
  const duration = Math.max(a.duration, musicEnd, 1, holdLength.current)
  const fitPps = Math.max(1e-3, (view.w - LABEL_W - 24) / duration)
  const maxPps = Math.max(fitPps, Math.min(fps * 24, 8e6 / duration))
  const pps = Math.min(maxPps, Math.max(fitPps, zoom ?? fitPps))
  const contentW = Math.floor(LABEL_W + duration * pps + 24)
  // Combined Studio: the music rows read the effective zoom from here; the axis is released when this view goes away.
  useEffect(() => {
    if (!linkAxis) return
    patchCombinedAxis({ active: true, pps })
  }, [linkAxis, pps])
  useEffect(() => {
    if (!linkAxis) return
    return () => patchCombinedAxis({ active: false, pps: null, zoom: null, scrollX: 0 })
  }, [linkAxis])
  // Follow a scroll made on the music rows.
  useLayoutEffect(() => {
    const el = scroller.current
    if (linkAxis && el && Math.abs(el.scrollLeft - axis.scrollX) > 1) el.scrollLeft = axis.scrollX
  }, [linkAxis, axis.scrollX])
  // Collapsed Video = header line only (same as collapsed Music DOM headers): no summary strip.
  // Music Video (linkAxis): when every bottom canvas group is empty, also drop the "+ Add track" reserve so
  // Music packs against the Video header (Music band has its own Add track). Keep real overlays/text bands.
  const panelsBodyH = panelsOpen ? shownRows.length * rowH : 0
  const packCollapsedVideo = !panelsOpen && linkAxis && bandLayout.groupHdrs === 0
  const contentBottomH = packCollapsedVideo ? 0 : bottomH
  const contentPad = packCollapsedVideo ? 0 : 2
  const contentH = headerH + panelsBodyH + contentBottomH + contentPad
  // Music Video: size .combined-video to chrome (toolbar + overview + ruler slot) + content stack so collapsing
  // panels packs against the music band without clipping the Video group header. Remeasure when the portaled
  // combined ruler lands (ResizeObserver) — counting only the toolbar left the header hidden.
  useLayoutEffect(() => {
    if (!linkAxis) return
    const host = scroller.current?.closest('.combined-video') as HTMLElement | null
    if (!host) return
    const editor = host.querySelector('.tl-editor') as HTMLElement | null
    const apply = (): void => {
      const body = editor?.querySelector(':scope > .tl-body') as HTMLElement | null
      let chromeH = 0
      if (editor && body) {
        for (const child of Array.from(editor.children)) {
          if (child === body) break
          chromeH += (child as HTMLElement).offsetHeight
        }
      } else {
        chromeH = (host.querySelector('.tl-toolbar') as HTMLElement | null)?.offsetHeight ?? 0
      }
      const h = combinedVideoPaneHeight(contentH, chromeH)
      host.style.flex = `0 0 ${h}px`
      host.style.minHeight = '0'
      host.style.maxHeight = 'none'
      host.dataset.contentH = String(contentH)
      host.dataset.chromeH = String(chromeH)
      host.dataset.panelsOpen = panelsOpen ? '1' : '0'
      host.dataset.groupHeaderH = String(GROUP_HEADER_H)
      host.dataset.headerStackH = String(headerH)
      host.dataset.panelsHdrY = String(panelsHdrY)
      host.dataset.panelsBodyH = String(panelsBodyH)
      host.dataset.contentBottomH = String(contentBottomH)
      host.dataset.packCollapsed = packCollapsedVideo ? '1' : '0'
      host.dataset.groupHdrs = String(bandLayout.groupHdrs)
      host.dataset.bottomH = String(bottomH)
    }
    apply()
    if (!editor || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => apply())
    ro.observe(editor)
    for (const child of Array.from(editor.children)) ro.observe(child)
    return () => ro.disconnect()
  }, [linkAxis, contentH, panelsOpen])
  const stale = a.edited && a.generatedFrom !== recipeHash(project)

  if (!(preview?.playing ?? false)) playhead.current = preview?.time ?? playhead.current

  useLayoutEffect(() => {
    const el = scroller.current!
    const ro = new ResizeObserver(() => {
      setView({ w: el.clientWidth, h: el.clientHeight })
      requestDraw() // even when the size state is unchanged: the backing store may be stale
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Redraw when the window comes back (a hidden or minimised window gets no animation frames), when it
  // gains focus, and when the device pixel ratio changes (monitor change, Windows scaling): none of
  // them fires a resize.
  useEffect(() => {
    const wake = (): void => requestDraw()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    let mq: MediaQueryList | null = null
    const arm = (): void => {
      mq?.removeEventListener('change', onDpr)
      mq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`)
      mq.addEventListener('change', onDpr)
    }
    const onDpr = (): void => {
      arm()
      requestDraw()
    }
    arm()
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
      mq?.removeEventListener('change', onDpr)
    }
  }, [])

  useLayoutEffect(() => {
    if (pendingScroll.current === null || !scroller.current) return
    scroller.current.scrollLeft = pendingScroll.current
    pendingScroll.current = null
  })

  // Start where the shared view state says (docked or detached): restore the scroll once, when the size is known.
  const scrollRestored = useRef(false)
  useLayoutEffect(() => {
    if (scrollRestored.current || view.w === 0 || !scroller.current) return
    scrollRestored.current = true
    if (tv.scrollX > 0) scroller.current.scrollLeft = tv.scrollX
  })
  // The scroll position is remembered a moment after it settles (not on every pixel).
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => void (scrollTimer.current && clearTimeout(scrollTimer.current)), [])
  const onScrolled = (): void => {
    requestDraw()
    setScrollX(scroller.current?.scrollLeft ?? 0)
    setScrollY(scroller.current?.scrollTop ?? 0)
    if (linkAxis) patchCombinedAxis({ scrollX: scroller.current?.scrollLeft ?? 0 })
    if (!scrollRestored.current) return
    if (scrollTimer.current) clearTimeout(scrollTimer.current)
    scrollTimer.current = setTimeout(() => {
      scrollTimer.current = null
      if (scroller.current) patchTimelineView({ scrollX: Math.max(0, Math.round(scroller.current.scrollLeft)) })
    }, 250)
  }

  /** Drag the edge of the label column (horizontal) or the bottom of the header (row height). */
  const startGrip = (e: React.PointerEvent<HTMLDivElement>, axis: 'x' | 'y'): void => {
    e.preventDefault()
    e.stopPropagation()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const x0 = e.clientX
    const y0 = e.clientY
    const w0 = LABEL_W
    const h0 = rowH
    const base = baseRowH
    const move = (m: PointerEvent): void => {
      if (axis === 'x') patchTimelineView({ labelW: clampLabelW(w0 + (m.clientX - x0)) })
      else patchTimelineView({ rowStep: stepForHeight(base, Math.max(ROW_H_MIN, Math.min(ROW_H_MAX, h0 + (m.clientY - y0)))) })
      requestDraw()
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }
  const gripKey = (e: React.KeyboardEvent, axis: 'x' | 'y'): void => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!d) return
    e.preventDefault()
    if (axis === 'x') patchTimelineView({ labelW: clampLabelW(LABEL_W + d * 8) })
    else patchTimelineView({ rowStep: clampRowStep(rowStep + d) })
    requestDraw()
  }

  const geo = (): { sx: number; sy: number; w: number; h: number } => {
    const el = scroller.current
    return { sx: el?.scrollLeft ?? 0, sy: el?.scrollTop ?? 0, w: el?.clientWidth ?? 0, h: el?.clientHeight ?? 0 }
  }
  const timeAt = (x: number): number => Math.max(0, (x - LABEL_W + geo().sx) / pps)
  const xOf = (t: number, sx = geo().sx): number => LABEL_W + t * pps - sx
  const rowAt = (y: number): number => {
    const g = geo()
    if (y < headerH || y >= g.h - bottomH) return -1
    const p = Math.floor((y - headerH + g.sy) / rowH)
    return p >= 0 && p < rowList.length ? rowList[p] : -1
  }
  /** The bottom strip of a panel row (J/L sound-edge handles, see drawJlStrip). */
  const inJlBand = (y: number): boolean => {
    const g = geo()
    return y >= headerH && y < g.h - bottomH && rowH - (((y - headerH + g.sy) % rowH) + rowH) % rowH <= JL_BAND_PX + 2
  }
  /** Track header content for panel row `r`: a sub-label when the row is tall enough; M/S (+ lock/hide/colour when wide). */
  const headerCtl = (r: number): { sub: string; btns: boolean; lockBtns: boolean; trackBtns: boolean } => {
    const cfg = project.panels[r]
    const sub = rowH >= 28 && cfg ? (cfg.source === 'mirror' ? `Mirror of panel ${cfg.mirrorOf + 1}` : cfg.source === 'assigned' ? 'Assigned media' : 'Auto media') : ''
    const btns = editable && LABEL_W >= 120 && rowH >= 18
    const lockBtns = btns && LABEL_W >= 150
    return { sub, btns, lockBtns, trackBtns: lockBtns && LABEL_W >= 186 }
  }
  /**
   * Which header button is at x, or -1.
   * From the right: Solo=1, Mute=0; lockBtns also Sync=3, Lock=2; trackBtns also Hide=4, Colour=5.
   */
  const headerBtnAt = (x: number, lockBtns = false, trackBtns = false): number => {
    const order = trackBtns ? [1, 0, 4, 5, 3, 2] : lockBtns ? [1, 0, 3, 2] : [1, 0]
    for (let i = 0; i < order.length; i++) {
      const bx = LABEL_W - 4 - (i + 1) * HDR_BTN_W - i * 2
      if (x >= bx && x < bx + HDR_BTN_W) return order[i]
    }
    return -1
  }
  const laneFlagsAt = (row: number): { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string } => {
    const at = sceneAt(a, playhead.current)?.scene ?? a.scenes[0]
    const panel = at?.panels.find((p) => p.index === row && p.mirrorOf === null)
    return {
      locked: panel?.locked === true,
      syncLock: panel?.syncLock === true,
      hidden: panel?.hidden === true,
      color: panel?.color
    }
  }
  const musicLaneFlags = (): { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string } => ({
    locked: a.musicLocked === true,
    syncLock: a.musicSyncLock === true,
    hidden: a.musicHidden === true,
    color: a.musicColor
  })
  const editLaneLock = (target: 'music' | number, kind: 'lock' | 'sync', next: boolean, undoLabel: string): void => {
    if (!editable) return
    if (target === 'music') {
      const op = kind === 'lock' ? 'lane.lock' : 'lane.syncLock'
      const args = kind === 'lock' ? { lane: 'music', locked: next } : { lane: 'music', syncLock: next }
      applyProjectOps({ v: OPS_VERSION, label: undoLabel, ops: [{ id: '1', op, args }] }, 'user')
      return
    }
    const at = sceneAt(a, playhead.current)?.scene ?? a.scenes[0]
    const panel = at?.panels.find((p) => p.index === target && p.mirrorOf === null)
    if (!at || !panel) {
      setPanelNote('Move the playhead to a scene that has that lane.')
      return
    }
    const op = kind === 'lock' ? 'lane.lock' : 'lane.syncLock'
    const args =
      kind === 'lock'
        ? { sceneId: at.id, panelId: panel.id, locked: next }
        : { sceneId: at.id, panelId: panel.id, syncLock: next }
    applyProjectOps({ v: OPS_VERSION, label: undoLabel, ops: [{ id: '1', op, args }] }, 'user')
  }
  const editLaneTrack = (target: 'music' | number, kind: 'hide' | 'color', value: boolean | string, undoLabel: string): void => {
    if (!editable) return
    if (target === 'music') {
      const op = kind === 'hide' ? 'lane.hide' : 'lane.color'
      const args = kind === 'hide' ? { lane: 'music', hidden: value === true } : { lane: 'music', color: typeof value === 'string' ? value : '' }
      applyProjectOps({ v: OPS_VERSION, label: undoLabel, ops: [{ id: '1', op, args }] }, 'user')
      return
    }
    const at = sceneAt(a, playhead.current)?.scene ?? a.scenes[0]
    const panel = at?.panels.find((p) => p.index === target && p.mirrorOf === null)
    if (!at || !panel) {
      setPanelNote('Move the playhead to a scene that has that lane.')
      return
    }
    const op = kind === 'hide' ? 'lane.hide' : 'lane.color'
    const args =
      kind === 'hide'
        ? { sceneId: at.id, panelId: panel.id, hidden: value === true }
        : { sceneId: at.id, panelId: panel.id, color: typeof value === 'string' ? value : '' }
    applyProjectOps({ v: OPS_VERSION, label: undoLabel, ops: [{ id: '1', op, args }] }, 'user')
  }
  const inPanelsHdr = (y: number): boolean => y >= panelsHdrY && y < headerH
  const addPanelState = addButtonState(project)
  const addPanelFromTimeline = (): void => {
    if (!editable) return
    setPanelNote(addPanelNow().message)
  }
  // Collapsed Video drops the summary strip (header-only); keep the hook so pointer/hover paths stay typed.
  const inPanelsSummary = (_y: number): boolean => false
  const togglePanels = (): void =>
    patchTimelineView({ collapsedGroups: panelsOpen ? [...tv.collapsedGroups, 'panels'] : tv.collapsedGroups.filter((id) => id !== 'panels') })
  /** Alt+click a section header: expand every group when any is collapsed; otherwise collapse all non-empty groups. */
  const toggleAllVideoGroups = (): void => {
    const ids: Array<'panels' | 'music' | 'overlays' | 'text' | 'backgrounds'> = ['panels', 'music', 'overlays', 'text', 'backgrounds']
    const any = ids.some((id) => tv.collapsedGroups.includes(id))
    patchTimelineView({ collapsedGroups: any ? [] : [...ids] })
  }
  /** Selecting a soundtrack clip expands the Audio (video sound) group if it was folded. */
  const selectMusicExpand = (id: string | null): void => {
    selectMusic(id)
    if (id && tv.collapsedGroups.includes('music')) {
      patchTimelineView({ collapsedGroups: tv.collapsedGroups.filter((g) => g !== 'music') })
    }
  }
  // Bodies of the bottom groups: music/overlays/text rows only when their group is open (a folded one has a summary strip).
  const inMusic = (y: number): boolean => musicOpen && y >= bl(geo().h).music && y < bl(geo().h).ovHdr
  const inTexts = (y: number): boolean => textOpen && bandH > 0 && y >= geo().h - bandH
  const inOverlays = (y: number): boolean => ovOpen && ovH > 0 && y >= bl(geo().h).ov && y < bl(geo().h).textHdr
  /** The bottom group whose header (or folded summary) holds `y`, or null. */
  const bottomGroupAt = (y: number): 'music' | 'overlays' | 'text' | null => {
    const l = bl(geo().h)
    const e = emptyGroup
    if (!e.music && y >= l.musicHdr && y < l.music) return 'music'
    if (!e.music && !musicOpen && y >= l.music && y < l.ovHdr) return 'music'
    if (!e.overlays && y >= l.ovHdr && y < l.ov) return 'overlays'
    if (!e.overlays && !ovOpen && y >= l.ov && y < l.textHdr) return 'overlays'
    if (!e.text && y >= l.textHdr && y < l.text) return 'text'
    if (!e.text && !textOpen && y >= l.text && y < geo().h - addRowH) return 'text'
    return null
  }
  const inBottomHeader = (y: number): boolean => {
    const l = bl(geo().h)
    const e = emptyGroup
    return (!e.music && y >= l.musicHdr && y < l.music) || (!e.overlays && y >= l.ovHdr && y < l.ov) || (!e.text && y >= l.textHdr && y < l.text)
  }
  /** The "+ Add track" row under the bottom groups (only while an empty group is hidden). */
  const inAddRow = (y: number): boolean => addRowH > 0 && y >= geo().h - addRowH && y < geo().h
  const addTrackMenu = (at: { x: number; y: number }): void => {
    // Music Video with song lanes: the green "+ Add track" must open the same DAW choices as Music
    // (Audio / MIDI-Instrument / …), not the Library soundtrack picker (which looked like a no-op).
    const dawItems: MenuItem[] = songLanes
      ? DAW_ADD_TRACK_CHOICES.map((c) => ({
          label: c.label,
          title: c.title,
          onSelect: () => {
            const m = readMusic(store.getState().project.music)
            if (m.status === 'ok') runDawAddTrack(m.section, c.id)
          }
        }))
      : []
    setMenu({
      ...at,
      items: [
        ...(emptyBg ? [{ label: 'Background layer…', title: 'Colour, picture or video behind the panels', onSelect: () => bgGroupMenu(at) }] : []),
        ...(emptyGroup.music && !songLanes ? [{ label: 'Music track…', title: 'Pick a music file from the Library', onSelect: () => addToGroup('music') }] : []),
        ...dawItems,
        ...(emptyGroup.overlays ? [{ label: 'Overlay picture or video…', title: 'Adds an overlay layer from a file', onSelect: () => addToGroup('overlays') }] : []),
        ...(emptyGroup.text ? [{ label: 'Title text at the playhead', title: 'Adds a title where the playhead is', onSelect: () => addToGroup('text') }] : [])
      ]
    })
  }
  /** A group header's button ("+" or menu) sits at the right end of the header column. */
  const inHdrBtn = (x: number): boolean => x > LABEL_W - 22 && x <= LABEL_W
  const toggleGroup = (id: 'music' | 'overlays' | 'text'): void =>
    patchTimelineView({ collapsedGroups: tv.collapsedGroups.includes(id) ? tv.collapsedGroups.filter((g) => g !== id) : [...tv.collapsedGroups, id] })
  /** "+" on a group header: the existing flows (a title at the playhead, an overlay file, the music Library picker). */
  const addToGroup = (id: 'music' | 'overlays' | 'text'): void => {
    if (!editable) return
    if (id === 'text') addTitle()
    else if (id === 'overlays')
      void window.api.pickFiles('media').then((paths) => (paths.length ? addLayerFiles(paths) : undefined))
    else onAddMusic?.()
  }
  /** Index into `ovRows` at `y` in the overlays band, or -1. */
  const ovRowAt = (y: number): number => {
    if (!inOverlays(y)) return -1
    const r = Math.floor((y - bl(geo().h).ov - 1 + ovScroll.current) / TEXT_H)
    return r >= 0 && r < ovRows.length ? r : -1
  }
  const inBg = (y: number): boolean => y >= bgY && y < panelsHdrY
  const inBgHdr = (y: number): boolean => y >= bgHdrY && y < bgY
  /** The layer whose row holds `y` (open group), or -1. */
  const bgLayerAt = (y: number): number => {
    if (!bgOpen || !inBg(y)) return -1
    for (let k = 0; k < bgCount; k++) if (y >= bgY + bgRowTops.tops[k] && y < bgY + bgRowTops.tops[k] + bgRowH(k)) return k
    return -1
  }
  const toggleBgGroup = (): void =>
    patchTimelineView({ collapsedGroups: bgOpen ? [...tv.collapsedGroups, 'backgrounds'] : tv.collapsedGroups.filter((g) => g !== 'backgrounds') })
  /** Index into `textRows` at `y` in the text band, or -1. */
  const textRowAt = (y: number): number => {
    if (!inTexts(y)) return -1
    const r = Math.floor((y - (geo().h - bandH) - 1 + textScroll.current) / TEXT_H)
    return r >= 0 && r < textRows.length ? r : -1
  }

  // ---- Drawing ----
  const drawRef = useRef<() => void>(() => {})
  type CanvasCol = Parameters<typeof meterColors>[0]
  /** Meter probe canvas for the harness: an untainted copy of the Music lane meter. */
  const paintMeterProbe = (probe: HTMLCanvasElement, col: CanvasCol): void => {
    const dpr = Math.max(1, window.devicePixelRatio || 1)
    const pw = METER_W
    const ph = MUSIC_H
    if (probe.width !== Math.round(pw * dpr) || probe.height !== Math.round(ph * dpr)) {
      probe.width = Math.round(pw * dpr)
      probe.height = Math.round(ph * dpr)
      probe.style.width = `${pw}px`
      probe.style.height = `${ph}px`
    }
    const pc = probe.getContext('2d')
    if (pc) {
      pc.setTransform(dpr, 0, 0, dpr, 0, 0)
      pc.clearRect(0, 0, pw, ph)
      drawLaneHeaderMeter(pc, 0, 0, pw, ph, laneMeterOf('music'), meterColors(col))
    }
    probe.dataset['peak'] = String(lastMusicMeterPeak)
    probe.dataset['rms'] = String(lastMusicMeterRms)
  }
  /** Backgrounds group header (arrow, name, count, menu) and, open, a label per layer: eye, lock, name and opacity. */
  const drawBgGroupLabels = (c: CanvasRenderingContext2D, col: { panel: string; panel2: string; muted: string; text: string; accent: string }): void => {
    if (!emptyBg) {
      c.fillStyle = col.panel2
      c.fillRect(0, bgHdrY, LABEL_W, GROUP_HEADER_H - 1)
      c.fillStyle = col.text
      c.textBaseline = 'middle'
      c.fillText(`${bgOpen ? '▾' : '▸'} Other · ${bgList.length}`, 4, bgHdrY + GROUP_HEADER_H / 2)
      if (editable) {
        c.textAlign = 'right'
        c.fillText('⋯', LABEL_W - 8, bgHdrY + GROUP_HEADER_H / 2)
        c.textAlign = 'left'
      }
    }
    c.textBaseline = 'middle'
    if (!bgOpen || emptyBg) return
    for (let k = 0; k < bgCount; k++) {
      const ry = bgY + bgRowTops.tops[k]
      const rh = bgRowH(k)
      const rule = bgList[k]
      const sel = bgLayerSel === k
      c.fillStyle = sel ? withAlpha(col.accent, 0.25) : col.panel
      c.fillRect(0, ry, LABEL_W, rh)
      if (!rule) {
        c.fillStyle = col.muted
        c.fillText('none', 6, ry + Math.min(rh, BG_H) / 2)
        continue
      }
      const mid = ry + Math.min(rh, BG_H) / 2
      const shown = rule.enabled !== false
      c.fillStyle = shown ? col.text : col.muted
      c.fillText(shown ? '◉' : '○', 4, mid)
      c.globalAlpha = rule.locked ? 1 : 0.3
      c.fillStyle = col.text
      c.fillText(rule.locked ? '🔒' : '🔓', 16, mid)
      c.globalAlpha = 1
      const op = layerOpacity(rule)
      const bl = layerBlend(rule)
      // The opacity (and a blend other than normal) keeps its place at the right; the name gives way to it.
      const tail = `${op < 1 ? `${Math.round(op * 100)}%` : ''}${bl !== 'normal' ? ` ${bl}` : ''}`.trim()
      const tailW = tail ? c.measureText(tail).width + 4 : 0
      c.fillStyle = shown ? col.text : col.muted
      c.save()
      c.beginPath()
      c.rect(30, ry, LABEL_W - 32, rh)
      c.clip()
      c.fillText(fitText(c, layerName(rule, k), Math.max(12, LABEL_W - 36 - tailW)), 31, mid)
      if (tail) {
        c.fillStyle = col.accent
        c.textAlign = 'right'
        c.fillText(tail, LABEL_W - 3, mid)
        c.textAlign = 'left'
      }
      c.restore()
    }
  }
  drawRef.current = () => {
    const el = canvas.current
    const probe = meterProbe.current
    const g = geo()
    if (!el || !g.w || !g.h) return
    const dpr = window.devicePixelRatio || 1
    const size = canvasSize(g.w, g.h, dpr)
    if (el.width !== size.width || el.height !== size.height) {
      el.width = size.width
      el.height = size.height
    }
    // The CSS size is set every frame from the scroller, so it can never lag the backing store.
    const cssW = `${size.cssW}px`
    const cssH = `${size.cssH}px`
    if (el.style.width !== cssW) el.style.width = cssW
    if (el.style.height !== cssH) el.style.height = cssH
    // Test hook (harness): counts completed paints, so a check can assert that a draw followed an event.
    el.dataset.paints = String((Number(el.dataset.paints) || 0) + 1)
    const c = el.getContext('2d')!
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    const css = getComputedStyle(el)
    const v = (name: string, fallback: string): string => css.getPropertyValue(name).trim() || fallback
    const col = {
      // design-check-allow on each line: fallbacks used only when the theme variable is missing
      bg: v('--bg', '#111'), // design-check-allow: theme variable fallback
      panel: v('--panel', '#1b1b1f'), // design-check-allow: theme variable fallback
      panel2: v('--panel-2', '#25252b'), // design-check-allow: theme variable fallback
      border: v('--border', '#333'), // design-check-allow: theme variable fallback
      muted: v('--muted', '#888'), // design-check-allow: theme variable fallback
      text: v('--text', '#eee'), // design-check-allow: theme variable fallback
      accent: v('--accent', '#7c5cff'), // design-check-allow: theme variable fallback
      danger: v('--danger', '#e5484d'), // design-check-allow: theme variable fallback
      audio: v('--audio', '#3fb68b') // design-check-allow: theme variable fallback
    }
    const kinds: Record<string, string> = {}
    for (const [k, name] of Object.entries(KIND_COLOR)) kinds[k] = v(name, '#888') // design-check-allow: theme variable fallback
    c.clearRect(0, 0, g.w, g.h)
    c.fillStyle = col.panel
    c.fillRect(0, 0, g.w, g.h)
    const t0 = Math.max(0, (g.sx - 0) / pps)
    const t1 = (g.sx + g.w - LABEL_W) / pps
    const X = (t: number): number => LABEL_W + t * pps - g.sx
    const rowsTop = headerH
    const rowsBottom = g.h - bottomH
    const firstRow = Math.max(0, Math.floor(g.sy / rowH))
    const lastRow = Math.min(rowList.length - 1,Math.floor((g.sy + rowsBottom - rowsTop) / rowH))
    const keys = getSelection().keys
    const d = drag.current
    const tileBudget = { left: MAX_TILES_PER_FRAME }
    thumbQueue.beginFrame()
    stripQueue.beginFrame()

    drawTimelinePanelRows(
      c, g, col, kinds, LABEL_W, rowsTop, rowsBottom, firstRow, lastRow, rowList, rowH, model, t0, t1, X, pps, visual, keys, d, tileBudget, requestDraw, posOf, spans, panelsOpen, shownRows, selectedScenes, a, scenes, headerH, laneFlagsAt
    )
    const peGhost = getPointEditGhost()
    if (peGhost) {
      drawPointEditGhost(c, {
        ghost: peGhost,
        labelW: LABEL_W,
        rowsTop,
        rowH,
        firstRow,
        rowList: rowList.map((index) => ({ index })),
        scrollY: g.sy,
        xOf: X,
        accent: col.accent,
        width: g.w
      })
    }

    drawTimelinePanelLabels(
      c,
      g,
      col,
      v,
      LABEL_W,
      rowsTop,
      rowsBottom,
      firstRow,
      lastRow,
      rowList,
      rowH,
      model,
      project,
      headerCtl,
      laneFlagsAt,
      playhead.current,
      requestDraw,
      laneChipFocusRef.current
    )

    drawTimelineRulerBands(c, g, col, LABEL_W, headerH, rulerH, secH, pps, t0, t1, X, sections, mkLayer.current ?? undefined, d, a, showScenes, selectedScenes, scenes, collapsedIds, model, roll)
    drawBackgrounds(c, g, X, t0, t1, col, kinds)
    c.fillStyle = col.panel
    c.fillRect(0, 0, LABEL_W, headerH)
    c.fillStyle = col.muted
    if (showScenes) c.fillText(roll ? 'Scenes ⇄' : 'Scenes', 6, rulerH + SCENE_H / 2)
    drawBgGroupLabels(c, col)
    // Panels (Video) group header only when folded — no clip-summary band under the line (matches Music collapsed height).
    c.fillStyle = col.panel2
    c.fillRect(0, panelsHdrY, LABEL_W, GROUP_HEADER_H - 1)
    c.fillStyle = col.text
    c.font = '600 11px system-ui, sans-serif'
    c.textBaseline = 'middle'
    c.fillText(`${panelsOpen ? '▾' : '▸'}  Video · ${model.rowCount}`, 5, panelsHdrY + GROUP_HEADER_H / 2)
    if (editable) {
      c.globalAlpha = addPanelState.enabled ? 1 : 0.35
      c.textAlign = 'right'
      c.fillText('+', LABEL_W - 8, panelsHdrY + GROUP_HEADER_H / 2)
      c.textAlign = 'left'
      c.globalAlpha = 1
    }

    // Bottom groups: headers (arrow, name, count, "+") and, when folded, a summary strip of the time they occupy.
    const L = bl(g.h)
    if (addRowH) {
      const ay = g.h - addRowH
      c.fillStyle = col.bg
      c.fillRect(0, ay, g.w, addRowH)
      c.fillStyle = col.panel2
      c.fillRect(0, ay, LABEL_W, addRowH - 1)
      c.fillStyle = col.accent
      c.font = '10px system-ui, sans-serif'
      c.textBaseline = 'middle'
      c.fillText('+ Add track', 6, ay + addRowH / 2)
    }
    timelineCanvasGroupHdr(c, col, LABEL_W, editable, linkAxis, L.musicHdr, musicOpen, 'Audio (video sound)', music.length)
    timelineCanvasGroupHdr(c, col, LABEL_W, editable, linkAxis, L.ovHdr, ovOpen, 'Overlays', ovRows.length)
    timelineCanvasGroupHdr(c, col, LABEL_W, editable, linkAxis, L.textHdr, textOpen, 'Titles / Text', (a.texts ?? []).length)
    if (!musicOpen && !emptyGroup.music) timelineCanvasGroupSummary(c, col, LABEL_W, g, X, t0, t1, L.music, GROUP_SUMMARY_H, music.map((m) => ({ from: m.start, to: m.start + m.clip.duration })))
    if (!ovOpen && ovH) timelineCanvasGroupSummary(c, col, LABEL_W, g, X, t0, t1, L.ov, ovH, ovRows.flatMap((r) => (r.span ? [{ from: r.span.f0 / fps, to: r.span.f1 / fps }] : [])))
    if (!textOpen && bandH)
      timelineCanvasGroupSummary(c, col, LABEL_W, g, X, t0, t1, L.text, bandH, textRows.flatMap((r) => (r.sub ? [] : r.shows.filter((s) => !s.skipped).map((s) => ({ from: s.f0 / fps, to: s.f1 / fps })))))

    const my = L.music
    if (musicOpen && !emptyGroup.music) {
      drawTimelineMusicOpen(
        c,
        g,
        col,
        LABEL_W,
        my,
        editable,
        music,
        project,
        t0,
        t1,
        X,
        pps,
        musicSel,
        requestDraw,
        a,
        musicEnd,
        fps,
        getTimelineView().waveformZoom,
        playhead.current
      )
    }

    if (ovH && ovOpen) drawOverlays(c, g, X, t0, t1, col)
    if (bandH && textOpen) drawTexts(c, g, X, t0, t1, col, hatchTile(col.danger))

    // Untainted Music meter probe + datasets for harness (timeline canvas may be cross-origin tainted).
    el.dataset['musicMeterPeak'] = String(lastMusicMeterPeak)
    el.dataset['musicMeterRms'] = String(lastMusicMeterRms)
    el.dataset['waveHalfMax'] = String(lastMusicWaveHalfMax)
    el.dataset['waveformZoom'] = String(getTimelineView().waveformZoom)
    if (probe) paintMeterProbe(probe, col)

    // Playhead: a DOM <Playhead> overlay (ui/Playhead.tsx), positioned here from the same ref.
    placePlayhead(X(playhead.current), g.w)
  }

  /** Moves the DOM playhead overlay (no React state per frame); hidden while it is outside the clip area. */
  const placeHover = (x: number | null, y?: number): void => {
    const host = hoverHost.current
    if (!host) return
    const show = x !== null && x >= LABEL_W
    host.style.display = show ? '' : 'none'
    if (show) host.style.transform = `translateX(${Math.round(x)}px)`
    placeClipScrub(show ? x : null, y)
  }
  /** Hover-scrub over a video clip: the cached filmstrip frame under the pointer in a small box by the hover line (no decoder; follows Preferences > Hover previews). */
  const placeClipScrub = (x: number | null, y: number | undefined): void => {
    const box = scrubBox.current
    if (!box) return
    let hit: { frame: number; source: number; img: HTMLImageElement } | null = null
    if (x !== null && y !== undefined && hoverController().autoplay) {
      const r = rowAt(y)
      const t = timeAt(x)
      const b = r >= 0 ? blockAt(model.rows[r], t) : null
      const item = b?.item
      if (b && item && !item.missing && item.kind === 'video' && item.naturalDuration && canScrub('video', item.naturalDuration)) {
        const f = clipHoverFrame(t, b.x0, b.x1, b.clip.in ?? 0, item.naturalDuration)
        const img = f ? stripFor(item.path, item.naturalDuration, requestDraw) : null
        if (f && img) hit = { ...f, img }
      }
    }
    box.style.display = hit ? '' : 'none'
    if (!hit || x === null) return
    box.style.backgroundImage = `url("${hit.img.src}")`
    box.style.backgroundSize = `${STRIP_FRAMES * 100}% 100%`
    box.style.backgroundPosition = `${scrubBackgroundX(hit.frame)}% 0`
    const w = geo().w
    box.style.left = x + 8 + 96 > w ? '-104px' : '8px'
    box.style.top = `${Math.max(0, Math.round((y ?? 0) + 14))}px`
  }
  const placePlayhead = (px: number, w: number): void => {
    if (linkAxis) {
      // Combined: the one overlay in .combined-timeline draws the playhead for both groups (no playhead element here).
      setCombinedPlayheadSeconds(playhead.current)
      return
    }
    const host = phHost.current
    if (!host) return
    const visible = px >= LABEL_W - 1 && px <= w + 1
    host.style.display = visible ? '' : 'none'
    if (visible) host.style.transform = `translateX(${Math.round(px)}px)`
  }

  /**
   * The Backgrounds band (plan §5.1): a block per resolved item (colour swatch, or the file's kind
   * colour with thumbnails, a filmstrip when zoomed in), the base colour hatched as "none", joins
   * like clip joins, and the ranges the panels hide dimmed. Only blocks in view are drawn.
   */
  const drawBackgrounds = (
    c: CanvasRenderingContext2D,
    g: { w: number },
    X: (t: number) => number,
    t0: number,
    t1: number,
    col: Record<'bg' | 'muted' | 'text' | 'danger', string>,
    kinds: Record<string, string>
  ): void => {
    if (emptyBg) return
    if (bgOpen) {
      for (let k = 0; k < bgCount; k++) drawBgRow(c, g, X, t0, t1, col, kinds, k, bgY + bgRowTops.tops[k], bgRowH(k))
      return
    }
    // Folded: one strip of the composite, each layer laid over the ones below at its opacity (the montage's own layers).
    c.save()
    c.beginPath()
    c.rect(LABEL_W, bgY, g.w - LABEL_W, GROUP_SUMMARY_H)
    c.clip()
    c.fillStyle = col.bg
    c.fillRect(LABEL_W, bgY, g.w - LABEL_W, GROUP_SUMMARY_H)
    const fA = Math.floor(t0 * fps)
    const fB = Math.ceil(t1 * fps) + 1
    for (let k = 0; k < bgBand.rows.length; k++) {
      const rule = bgList[k]
      c.globalAlpha = rule ? (rule.enabled === false ? 0 : layerOpacity(rule)) : 1
      const blocks = bgBand.rows[k].blocks
      for (let i = bandIndexAfter(blocks, fA); i < blocks.length && blocks[i].f0 < fB; i++) {
        const b = blocks[i]
        const s = b.source
        if (!s) continue
        const item = s.kind === 'media' ? extra.get(s.sourceId) : undefined
        c.fillStyle = s.kind === 'color' ? s.color : item && !item.missing ? kinds[item.kind] ?? col.muted : col.danger
        const x0 = Math.max(LABEL_W, X(b.f0 / fps))
        c.fillRect(x0, bgY + 2, Math.max(1, X(b.f1 / fps) - x0 - 1), GROUP_SUMMARY_H - 4)
      }
    }
    c.globalAlpha = 1
    c.restore()
  }

  /** One layer's row: see `drawBackgrounds`. `y` is its top, `bgH` its height. */
  const drawBgRow = (
    c: CanvasRenderingContext2D,
    g: { w: number },
    X: (t: number) => number,
    t0: number,
    t1: number,
    col: Record<'bg' | 'muted' | 'text' | 'danger', string>,
    kinds: Record<string, string>,
    layer: number,
    y: number,
    bgH: number
  ): void => {
    const top = y + 2
    const h = bgH - 4
    c.save()
    c.beginPath()
    c.rect(LABEL_W, y, g.w - LABEL_W, bgH)
    c.clip()
    c.fillStyle = col.bg
    c.fillRect(LABEL_W, y + 1, g.w - LABEL_W, bgH - 2)
    const hatch = c.createPattern(hatchTile(col.muted), 'repeat')
    if (bgList[layer]?.enabled === false) {
      c.globalAlpha = 0.5
      c.fillStyle = hatch ?? col.muted
      c.fillRect(LABEL_W, top, g.w - LABEL_W, h)
      c.globalAlpha = 1
    }
    const blocks = bgBand.rows[layer]?.blocks ?? []
    const fA = Math.floor(t0 * fps)
    const fB = Math.ceil(t1 * fps) + 1
    c.font = '10px system-ui, sans-serif'
    c.textBaseline = 'middle'
    for (let i = bandIndexAfter(blocks, fA); i < blocks.length && blocks[i].f0 < fB; i++) {
      const b = blocks[i]
      const x = X(b.f0 / fps)
      const w = Math.max(1, ((b.f1 - b.f0) / fps) * pps - 1)
      const item = b.source?.kind === 'media' ? extra.get(b.source.sourceId) : undefined
      let label = 'none'
      let ink = col.text
      if (!b.source) {
        c.fillStyle = hatch ?? col.muted
        c.fillRect(x, top, w, h)
        ink = col.muted
      } else if (b.source.kind === 'color') {
        c.fillStyle = b.source.color
        c.fillRect(x, top, w, h)
        label = b.source.color
        ink = luminance(b.source.color) > 0.55 ? '#000' : '#fff' // design-check-allow: label ink on saved colour
      } else {
        c.fillStyle = item && !item.missing ? kinds[item.kind] ?? col.muted : col.danger
        c.fillRect(x, top, w, h)
        label = item ? `${displayTitle(item)}${item.missing ? ' (missing)' : ''}` : 'Missing file'
        ink = '#000' // design-check-allow: label ink on thumbnail
        const img = item && !item.missing ? rowThumb(item.path, requestDraw) : null
        if (img === 'locked') label += ' (locked)'
        else if (img) {
          // One thumbnail at the start; a filmstrip when zoomed in (near zoom) with room for several.
          const tw = Math.max(8, Math.round((h * 16) / 9))
          const step = tw + 2
          const strip = pps >= 100 && w >= step * 3
          const from = strip ? Math.max(x, x + Math.floor((LABEL_W - x) / step) * step) : x
          for (let tx = from; tx < x + w - 2 && tx < g.w; tx += step) {
            drawCover(c, img, tx + 1, top + 1, Math.min(tw, x + w - tx - 2), h - 2)
            if (!strip) break
          }
          if (!strip && w > tw + 30) {
            c.save()
            c.beginPath()
            c.rect(x + tw + 4, y, w - tw - 6, bgH)
            c.clip()
            c.fillStyle = ink
            c.fillText(label, x + tw + 5, y + bgH / 2)
            c.restore()
            label = ''
          } else if (strip) label = ''
        }
      }
      if (bgSel === `${b.scope}|${b.unit}`) {
        c.strokeStyle = '#fff' // design-check-allow: selection outline on clip colour
        c.lineWidth = 2
        c.strokeRect(x + 1, top, Math.max(1, w - 2), h)
      }
      if (label && w > 40) {
        c.save()
        c.beginPath()
        c.rect(x + 2, y, w - 4, bgH)
        c.clip()
        c.fillStyle = ink
        c.fillText(label, x + 4, y + bgH / 2)
        c.restore()
      }
    }
    // Ranges where the panels hide the background (the preview may pause it there).
    c.fillStyle = 'rgba(0,0,0,0.5)' // design-check-allow: covered-range shade over clip colour
    for (const [c0, c1] of bgBand.covered) {
      if (c1 < fA || c0 > fB) continue
      c.fillRect(X(c0 / fps), top, ((c1 - c0) / fps) * pps, h)
    }
    for (const j of bgBand.rows[layer]?.joins ?? []) {
      if (j.to < fA || j.from > fB) continue
      drawJoin(c, { row: -1, at: j.at / fps, from: j.from / fps, to: j.to / fps, label: '', short: false }, X, y, bgH, '#fff') // design-check-allow: join marker on clip colour
    }
    // Scene cuts, as in the rows.
    c.strokeStyle = col.muted
    c.globalAlpha = 0.6
    c.lineWidth = 1
    for (const s of a.scenes) {
      if (s.start <= t0 || s.start > t1) continue
      const sx = Math.round(X(s.start)) + 0.5
      c.beginPath()
      c.moveTo(sx, y)
      c.lineTo(sx, y + bgH)
      c.stroke()
    }
    c.globalAlpha = 1
    // The area badge (G5): where in the frame this layer is, as a small pill at the left of the strip.
    const area = normalizeArea(bgList[layer]?.area)
    if (area) {
      const text = areaLabel(area)
      c.font = '10px system-ui, sans-serif'
      const bw = c.measureText(text).width + 8
      c.fillStyle = 'rgba(0,0,0,0.7)' // design-check-allow: badge backing over thumbnail
      c.fillRect(LABEL_W + 3, y + 3, bw, bgH - 6)
      c.fillStyle = '#4fc3f7' // design-check-allow: badge ink over thumbnail
      c.textBaseline = 'middle'
      c.fillText(text, LABEL_W + 7, y + bgH / 2)
    }
    c.restore()
  }

  /** The text band (spec §19): a bar per text with its showings, and expanded rows of appearances or blocks. */
  const drawTexts = (
    c: CanvasRenderingContext2D,
    g: { w: number; h: number },
    X: (t: number) => number,
    t0: number,
    t1: number,
    col: Record<'panel' | 'bg' | 'border' | 'muted' | 'text' | 'danger', string>,
    hatchImg: HTMLCanvasElement
  ): void => {
    const by = g.h - bandH
    textScroll.current = Math.max(0, Math.min(textScroll.current, (textRows.length - bandRows) * TEXT_H))
    const hatch = c.createPattern(hatchImg, 'repeat')
    c.save()
    c.fillStyle = col.panel
    c.fillRect(0, by, g.w, bandH)
    c.fillStyle = col.border
    c.fillRect(0, by, g.w, 1)
    c.beginPath()
    c.rect(0, by + 1, g.w, bandH - 1)
    c.clip()
    c.font = '10px system-ui, sans-serif'
    c.textBaseline = 'middle'
    const F0 = Math.floor(t0 * fps)
    const F1 = Math.ceil(t1 * fps) + 1
    const XF = (f: number): number => X(f / fps)
    const first = Math.floor(textScroll.current / TEXT_H)
    for (let r = first; r < Math.min(textRows.length, first + bandRows + 1); r++) {
      const row = textRows[r]
      const t = textById.get(row.text)
      if (!t) continue
      const y = by + 1 + r * TEXT_H - textScroll.current
      const sel = textSel === t.id
      // Label: expand toggle, lock, name.
      c.save()
      c.beginPath()
      c.rect(0, y, LABEL_W - 2, TEXT_H)
      c.clip()
      c.fillStyle = TEXT_COLOR // track colour band, same family as the Music and Panel headers
      c.fillRect(0, y + 1, 3, TEXT_H - 2)
      c.fillStyle = sel ? col.text : col.muted
      c.fillText(row.sub ? (isScheduled(t) ? '  each' : '  blocks') : `${expandable(t) ? (expanded.has(t.id) ? '▾' : '▸') : ' '}${t.locked ? '🔒' : ''}${t.name}`, 3, y + TEXT_H / 2)
      c.restore()
      c.save()
      c.beginPath()
      c.rect(LABEL_W, y, g.w - LABEL_W, TEXT_H)
      c.clip()
      c.fillStyle = col.bg
      c.fillRect(LABEL_W, y + 1, g.w - LABEL_W, TEXT_H - 2)
      const base = t.hidden ? 0.35 : 1
      if (!row.sub) {
        const [i0, i1] = visibleShows(row, F0, F1)
        if (row.span) {
          const x = XF(row.span.f0)
          const w = Math.max(1, XF(row.span.f1) - x)
          c.globalAlpha = base * 0.3
          c.fillStyle = TEXT_COLOR
          c.fillRect(x, y + 2, w, TEXT_H - 4)
          // Showings, merged where they are closer than a pixel.
          c.globalAlpha = base
          let runA = -1
          let runB = -1
          for (let i = i0; i < i1; i++) {
            const it = row.shows[i]
            const a0 = XF(it.f0)
            const b0 = Math.max(a0 + 1, XF(it.f1) - 1)
            if (a0 <= runB + 1) runB = Math.max(runB, b0)
            else {
              if (runB > runA) c.fillRect(runA, y + 4, runB - runA, TEXT_H - 8)
              runA = a0
              runB = b0
            }
          }
          if (runB > runA) c.fillRect(runA, y + 4, runB - runA, TEXT_H - 8)
          if (sel) {
            c.strokeStyle = '#fff' // design-check-allow: selection outline on clip colour
            c.lineWidth = 2
            c.strokeRect(x + 1, y + 2, Math.max(1, w - 2), TEXT_H - 4)
          }
          if (w > 30) {
            c.fillStyle = col.text
            c.fillText(`${t.kind === 'title' ? 'T' : '¶'} ${t.name}`, Math.max(x, LABEL_W) + 4, y + TEXT_H / 2)
          }
        }
      } else {
        const [i0, i1] = visibleItems(row, F0, F1)
        const dense = i1 - i0 > (g.w - LABEL_W) / 3
        for (let i = i0; i < i1; i++) {
          const it = row.items[i]
          const x = XF(it.f0)
          const w = Math.max(1, XF(it.f1) - x - (dense ? 0 : 1))
          c.globalAlpha = base * (it.skipped ? 0.6 : 0.85)
          c.fillStyle = it.skipped ? (hatch ?? col.danger) : TEXT_COLOR
          c.fillRect(x, y + 2, w, TEXT_H - 4)
          c.globalAlpha = base
          if (focusItem?.text === t.id && (it.occ !== undefined ? it.occ === focusItem.occ : it.block === focusItem.block)) {
            c.strokeStyle = '#fff' // design-check-allow: focus outline on clip colour
            c.lineWidth = 2
            c.strokeRect(x + 1, y + 2, Math.max(1, w - 2), TEXT_H - 4)
          }
          if (it.changed) {
            c.fillStyle = '#fff' // design-check-allow: changed marker on clip colour
            c.beginPath()
            c.moveTo(x, y + 2)
            c.lineTo(x + 6, y + 2)
            c.lineTo(x, y + 8)
            c.fill()
          }
          if (!dense && w > 36) {
            c.save()
            c.beginPath()
            c.rect(x + 2, y, w - 4, TEXT_H)
            c.clip()
            c.fillStyle = '#000' // design-check-allow: label ink on clip colour
            const label = it.block !== undefined ? (t.blocks[it.block]?.text ?? '').split('\n')[0] : occLabel(it.occ!, a)
            c.fillText(label, x + 4, y + TEXT_H / 2)
            c.restore()
          }
        }
      }
      c.globalAlpha = 1
      c.restore()
    }
    // More rows than shown: a thumb at the right edge (the wheel scrolls the band).
    if (textRows.length > bandRows) {
      const h = bandH - 2
      c.fillStyle = col.muted
      c.fillRect(g.w - 4, by + 1 + (textScroll.current / (textRows.length * TEXT_H)) * h, 3, Math.max(6, (bandRows / textRows.length) * h))
    }
    c.restore()
  }

  /**
   * The Overlays band (plan §5.2): a bar per overlay layer where it shows, top layer first; the
   * selected one also shows the range it can move in (its clip or scene). Hidden layers are dimmed.
   */
  const drawOverlays = (
    c: CanvasRenderingContext2D,
    g: { w: number; h: number },
    X: (t: number) => number,
    t0: number,
    t1: number,
    col: Record<'panel' | 'bg' | 'border' | 'muted' | 'text', string>
  ): void => {
    const by = bl(g.h).ov
    ovScroll.current = Math.max(0, Math.min(ovScroll.current, (ovRows.length - ovShown) * TEXT_H))
    c.save()
    c.fillStyle = col.panel
    c.fillRect(0, by, g.w, ovH)
    c.fillStyle = col.border
    c.fillRect(0, by, g.w, 1)
    c.beginPath()
    c.rect(0, by + 1, g.w, ovH - 1)
    c.clip()
    c.font = '10px system-ui, sans-serif'
    c.textBaseline = 'middle'
    const XF = (f: number): number => X(f / fps)
    const F0 = Math.floor(t0 * fps)
    const F1 = Math.ceil(t1 * fps) + 1
    const first = Math.floor(ovScroll.current / TEXT_H)
    for (let r = first; r < Math.min(ovRows.length, first + ovShown + 1); r++) {
      const row = ovRows[r]
      const l = layerById.get(row.layer)
      if (!l) continue
      const y = by + 1 + r * TEXT_H - ovScroll.current
      const sel = textSel === l.id
      c.save()
      c.beginPath()
      c.rect(0, y, LABEL_W - 2, TEXT_H)
      c.clip()
      c.fillStyle = OV_COLOR // track colour band
      c.fillRect(0, y + 1, 3, TEXT_H - 2)
      c.fillStyle = sel ? col.text : col.muted
      c.fillText(`${l.locked ? '🔒' : ''}${l.name}`, 3, y + TEXT_H / 2)
      c.restore()
      c.save()
      c.beginPath()
      c.rect(LABEL_W, y, g.w - LABEL_W, TEXT_H)
      c.clip()
      c.fillStyle = col.bg
      c.fillRect(LABEL_W, y + 1, g.w - LABEL_W, TEXT_H - 2)
      const base = l.hidden ? 0.35 : 1
      if (sel && row.limit && (l.target === 'clip' || l.scene !== undefined) && row.limit.f1 > F0 && row.limit.f0 < F1) {
        c.globalAlpha = 0.12
        c.fillStyle = OV_COLOR
        c.fillRect(XF(row.limit.f0), y + 1, Math.max(1, XF(row.limit.f1) - XF(row.limit.f0)), TEXT_H - 2)
      }
      if (row.span && row.span.f1 > F0 && row.span.f0 < F1) {
        const x = XF(row.span.f0)
        const w = Math.max(1, XF(row.span.f1) - x - 1)
        c.globalAlpha = base * 0.85
        c.fillStyle = OV_COLOR
        c.fillRect(x, y + 2, w, TEXT_H - 4)
        c.globalAlpha = base
        if (sel) {
          c.strokeStyle = '#fff' // design-check-allow: selection outline on clip colour
          c.lineWidth = 2
          c.strokeRect(x + 1, y + 2, Math.max(1, w - 2), TEXT_H - 4)
        }
        if (w > 30) {
          c.save()
          c.beginPath()
          c.rect(x + 2, y, w - 4, TEXT_H)
          c.clip()
          c.fillStyle = '#000' // design-check-allow: label ink on clip colour
          const where = l.target === 'clip' ? '▶ ' : l.target === 'panel' ? `${panelShort(l.panel ?? 0, project.panels[l.panel ?? 0])} ` : ''
          c.fillText(`${where}${l.name}`, Math.max(x, LABEL_W) + 4, y + TEXT_H / 2)
          c.restore()
        }
      }
      c.globalAlpha = 1
      c.restore()
    }
    if (ovRows.length > ovShown) {
      const h = ovH - 2
      c.fillStyle = col.muted
      c.fillRect(g.w - 4, by + 1 + (ovScroll.current / (ovRows.length * TEXT_H)) * h, 3, Math.max(6, (ovShown / ovRows.length) * h))
    }
    c.restore()
  }

  const requestDraw = (): void => {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      drawRef.current()
    })
  }
  const setLaneChipFocusNow = (next: { row: number; kind: 'lock' | 'sync' } | null): void => {
    laneChipFocusRef.current = next
    setLaneChipFocus(next)
    requestDraw()
  }
  setLaneChipFocusNowRef.current = setLaneChipFocusNow
  // In-app check hook (same pattern as __mmSel): focus a lane lock/sync chip for harness shots.
  useEffect(() => {
    const w = window as unknown as {
      __mmLaneChipFocus?: { set: (v: { row: number; kind: 'lock' | 'sync' } | null) => void; get: () => { row: number; kind: 'lock' | 'sync' } | null }
    }
    w.__mmLaneChipFocus = {
      set: (v) => setLaneChipFocusNowRef.current(v),
      get: () => laneChipFocusRef.current
    }
    return () => {
      delete w.__mmLaneChipFocus
    }
  }, [])
  useEffect(requestDraw)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  // Forgotten (lock) or replaced (custom thumbnail) pictures: draw again so the new state shows at once.
  useEffect(() => {
    const offs = [onProtectedThumbsForgotten(requestDraw), onThumbRefreshed(() => requestDraw())]
    // Theme or accent changed (UI-1): the canvas reads the tokens when it draws.
    window.addEventListener('mm-appearance', requestDraw)
    return () => {
      offs.forEach((f) => f())
      window.removeEventListener('mm-appearance', requestDraw)
    }
  }, [])

  // While playing, follow the clock every frame (state updates come only ten times a second).
  const playing = !!preview?.playing
  useEffect(() => {
    if (!playing || !engine) return
    let raf = 0
    const tick = (): void => {
      playhead.current = engine.now()
      const el = scroller.current
      if (el && !drag.current) {
        const x = LABEL_W + playhead.current * pps - el.scrollLeft
        if (x > el.clientWidth - 16) el.scrollLeft += (el.clientWidth - LABEL_W) * 0.8
      }
      drawRef.current()
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, engine, pps])

  // "Reveal in timeline" (from the preview): scroll the clip into view; the zoom stays.
  const revealGeo = useRef({ model, pps, headerH, rowH, bottomH, posOf })
  revealGeo.current = { model, pps, headerH, rowH, bottomH, posOf }
  useEffect(
    () =>
      onRevealInTimeline((key) => {
        const el = scroller.current
        const g = revealGeo.current
        const b = el && g.model.rows.flat().find((x) => x.key === key)
        if (!el || !b || !el.clientWidth) return false
        const x0 = b.x0 * g.pps
        const x1 = b.x1 * g.pps
        // A collapsed scene is expanded when one of its clips is revealed.
        const inSpan = spanAt(spansRef.current, b.x0)
        if (inSpan) toggleCollapsed(store.getState().filePath, [inSpan.id], false)
        const span = el.clientWidth - LABEL_W - 24
        if (x0 < el.scrollLeft || x1 > el.scrollLeft + span) el.scrollLeft = Math.max(0, x1 - x0 > span ? x0 - 12 : (x0 + x1) / 2 - span / 2)
        const rowsH = el.clientHeight - g.headerH - g.bottomH
        const bp = g.posOf.get(b.row)
        // A collapsed row is shown again when something in it is revealed.
        if (bp === undefined) {
          setHiddenRows((h) => {
            const n = new Set(h)
            n.delete(b.row)
            return n
          })
          return true
        }
        const top = bp * g.rowH
        if (top < el.scrollTop || top + g.rowH > el.scrollTop + rowsH) el.scrollTop = Math.max(0, top - Math.max(0, (rowsH - g.rowH) / 2))
        el.focus({ preventScroll: true })
        drawRef.current()
        return true
      }),
    []
  )

  // ---- Zoom ----
  const zoomTo = (next: number, anchorX: number): void => {
    const el = scroller.current
    if (!el) return
    const p = Math.min(maxPps, Math.max(fitPps, next))
    const t = timeAt(anchorX)
    pendingScroll.current = Math.max(0, t * p - (anchorX - LABEL_W))
    setZoom(p <= fitPps * 1.0001 ? null : p)
  }
  const onWheel = (e: React.WheelEvent): void => {
    if (!e.ctrlKey) return
    const rect = scroller.current!.getBoundingClientRect()
    zoomTo(pps * Math.pow(1.0015, -e.deltaY), e.clientX - rect.left)
  }
  useEffect(() => {
    // React's wheel listener is passive; Ctrl+wheel must not zoom the whole window.
    const el = scroller.current!
    const stop = (e: WheelEvent): void => {
      if (e.ctrlKey) return e.preventDefault()
      // Alt+wheel on the timeline: vertical waveform zoom (display only; never gain).
      if (e.altKey) {
        e.preventDefault()
        const dir: 1 | -1 = e.deltaY < 0 ? 1 : -1
        patchTimelineView({ waveformZoom: stepWaveformZoom(getTimelineView().waveformZoom, dir) })
        drawRef.current()
        return
      }
      // The text band scrolls on its own when it has more rows than it shows.
      const { rows, shown, bandH: h, ovRows: oRows, ovShown: oShown, ovH: oh } = band.current
      const y = e.clientY - el.getBoundingClientRect().top
      if (h && rows > shown && y >= el.clientHeight - h) {
        e.preventDefault()
        textScroll.current = Math.max(0, Math.min((rows - shown) * TEXT_H, textScroll.current + Math.sign(e.deltaY) * TEXT_H))
        drawRef.current()
      } else if (oh && oRows > oShown && y >= el.clientHeight - h - GROUP_HEADER_H - oh && y < el.clientHeight - h - GROUP_HEADER_H) {
        // The overlays band scrolls the same way.
        e.preventDefault()
        ovScroll.current = Math.max(0, Math.min((oRows - oShown) * TEXT_H, ovScroll.current + Math.sign(e.deltaY) * TEXT_H))
        drawRef.current()
      }
    }
    el.addEventListener('wheel', stop, { passive: false })
    return () => el.removeEventListener('wheel', stop)
  }, [])

  // ---- Selection helpers ----
  const blockByKey = (key: string): Block | null => {
    const parts = key.split('/')
    const si = a.scenes.findIndex((s) => s.id === parts[0])
    const scene = a.scenes[si]
    const p = scene?.panels.find((x) => x.id === parts[1])
    if (!p) return null
    return model.rows[p.index].find((b) => b.key === key) ?? null
  }
  const select = (b: Block, ctrl: boolean, shift: boolean): void => {
    if (!b.ref) return
    const keys = new Set(getSelection().keys)
    const anchor = getSelection().anchor
    if (shift && anchor) {
      const from = blockByKey(anchor)
      if (from) {
        const lo = Math.min(from.x0, b.x0)
        const hi = Math.max(from.x1, b.x1)
        const r0 = Math.min(from.row, b.row)
        const r1 = Math.max(from.row, b.row)
        const next = ctrl ? keys : new Set<string>()
        for (let r = r0; r <= r1; r++) for (const x of model.rows[r]) if (x.ref && x.x0 < hi - 1e-9 && x.x1 > lo + 1e-9) next.add(x.key)
        setSelection(next, anchor)
        return
      }
    }
    if (ctrl) {
      if (keys.has(b.key)) keys.delete(b.key)
      else keys.add(b.key)
      setSelection(keys, b.key)
    } else setSelection([b.key], b.key)
  }
  const selectMatching = (how: 'source' | 'kind' | 'filter'): void => {
    const anchor = getSelection().anchor ?? [...getSelection().keys][0]
    const l = anchor ? locate(a, { scene: anchor.split('/')[0], panel: anchor.split('/')[1], clip: anchor.split('/')[2] }) : null
    if (!l) return
    const item = l.clip.sourceId ? media.get(l.clip.sourceId) : undefined
    const refs = allRefs(a, (_s, _p, c) => {
      if (how === 'source') return c.sourceId === l.clip.sourceId
      if (how === 'filter') return lookKey(c.look) === lookKey(l.clip.look)
      const other = c.sourceId ? media.get(c.sourceId) : undefined
      return (other?.kind ?? null) === (item?.kind ?? null)
    })
    setSelection(refs.map(refKey), anchor)
  }

  // ---- Pointer ----
  const local = (e: React.PointerEvent): { x: number; y: number } => {
    const rect = scroller.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left, y: e.clientY - rect.top }
  }
  const seekRaw = (t: number): void => {
    const end = Math.max(0, timeline.videoDuration - 1 / fps)
    const at = Math.min(end, Math.max(0, Math.round(t * fps) / fps))
    playhead.current = at
    engine?.seek(at)
    requestDraw()
  }
  // Combined Studio: a scrub here also moves the music playhead; the music side calls back into seekRaw (no echo).
  const seekRawRef = useRef(seekRaw)
  seekRawRef.current = seekRaw
  const seek = (t: number): void => {
    seekRaw(t)
    if (linkAxis) videoSeekedLinked(playhead.current)
  }
  useEffect(() => {
    if (!linkAxis) return
    return registerCombinedLink({ seekVideo: (s) => seekRawRef.current(s), fps, duration: timeline.videoDuration })
  }, [linkAxis, fps, timeline.videoDuration])
  // The shared playhead flag drags like the ruler (bubble + snap tag); the scroller is the measuring frame (labels take LABEL_W).
  const scrub = usePlayheadScrub({
    trackRef: scroller,
    pps,
    duration: timeline.videoDuration,
    bpm: 120,
    scrollLeft: (scroller.current?.scrollLeft ?? 0) - LABEL_W,
    stepSeconds: 1 / fps,
    onSeek: seek,
    getTime: () => playhead.current
  })
  /** Montage times to snap to near `t`, within a few pixels. */
  const snapTime = (t: number, alt: boolean, skip?: Block): { t: number; at: number | null } => {
    if (!snap || alt) return { t, at: null }
    const tol = SNAP_PX / pps
    let best = tol
    let hit: number | null = null
    const consider = (v: number): void => {
      const dist = Math.abs(v - t)
      if (dist < best) {
        best = dist
        hit = v
      }
    }
    consider(playhead.current)
    for (const v of markerSnapPoints(a.markers)) consider(v)
    for (const s of a.scenes) {
      consider(s.start)
      consider(s.start + s.duration)
    }
    for (const row of model.rows) {
      const i = firstAfter(row, t - tol)
      for (let j = Math.max(0, i - 1); j < row.length && row[j].x0 <= t + tol; j++) {
        if (row[j] === skip) continue
        consider(row[j].x0)
        consider(row[j].x1)
      }
    }
    return hit === null ? { t, at: null } : { t: hit, at: hit }
  }
  const moveTarget = (x: number, y: number): { target: MoveTarget | null; marker: { row: number; t: number } | null } => {
    const r = rowAt(y)
    if (r < 0) return { target: null, marker: null }
    const t = timeAt(x)
    const si = a.scenes.findIndex((s) => t < s.start + s.duration)
    const scene = a.scenes[si < 0 ? a.scenes.length - 1 : si]
    const panel = scene.panels.find((p) => p.index === r)
    if (!panel) return { target: null, marker: null }
    if (panel.mirrorOf !== null) return { target: null, marker: { row: r, t } }
    const lane = t - scene.start + panel.offset
    const before = panel.clips.find((c) => c.start + c.duration / 2 > lane) ?? null
    const laneEnd = panel.clips.reduce((n, c) => n + c.duration, 0)
    const markT = scene.start - panel.offset + (before ? before.start : laneEnd)
    return {
      target: { scene: scene.id, panel: panel.id, before: before?.id ?? null },
      marker: { row: r, t: Math.min(scene.start + scene.duration, Math.max(scene.start, markT)) }
    }
  }

  /** The music clip under `x` (the later one inside a crossfade), and the edge it is near. */
  const musicAt = (x: number): { m: (typeof music)[number]; edge: 'start' | 'end' | null } | null => {
    const t = timeAt(x)
    for (let i = music.length - 1; i >= 0; i--) {
      const m = music[i]
      const end = m.start + m.clip.duration
      if (Math.abs(xOf(end) - x) <= EDGE_PX) return { m, edge: 'end' }
      if (Math.abs(xOf(m.start) - x) <= EDGE_PX) return { m, edge: 'start' }
      if (t >= m.start && t < end) return { m, edge: null }
    }
    return null
  }

  // ---- Text band ----
  const toggleExpanded = (id: string): void =>
    setExpanded((s) => {
      const n = new Set(s)
      if (!n.delete(id)) n.add(id)
      return n
    })
  /** What is under `x` in a text row: an item (expanded rows; index) or the whole text (its bar; -1). */
  const textHit = (row: TrackRow, x: number): number | null => {
    const f = Math.floor(timeAt(x) * fps + 1e-6)
    if (row.sub) {
      const i = itemAt(row, f)
      return i >= 0 ? i : null
    }
    return row.span && f >= row.span.f0 && f < row.span.f1 ? -1 : null
  }
  /** What a press at `x` in `row` would drag; null when nothing is there. Edges only where they can be dragged. */
  const textPress = (row: TrackRow, x: number): TextPress | null => {
    if (!editable) return null
    const text = store.getState().project.arrangement.texts?.find((t) => t.id === row.text)
    if (!text) return null
    const hit = textHit(row, x)
    let press: TextPress | null = null
    if (row.sub) {
      const near = edgeAt(row, timeAt(x) * fps, (EDGE_PX / pps) * fps)
      if (near) press = { text, span: row.span, item: row.items[near.index], edge: near.edge }
      if (press && !textEdit(press, 0)) press = null
      if (!press && hit !== null) press = { text, span: row.span, item: row.items[hit], edge: null }
    } else if (row.span) {
      const edge = Math.abs(xOf(row.span.f1 / fps) - x) <= EDGE_PX ? 'end' : Math.abs(xOf(row.span.f0 / fps) - x) <= EDGE_PX ? 'start' : null
      if (edge) press = { text, span: row.span, item: null, edge }
      if (press && !textEdit(press, 0)) press = null
      if (!press && hit !== null) press = { text, span: row.span, item: null, edge: null }
    }
    return press
  }
  const textEdit = (p: TextPress, dt: number): TrackEdit | null =>
    p.item ? (p.edge ? trimItem(p.text, p.item, fps, p.edge, dt) : moveItem(p.text, p.item, fps, dt)) : p.edge ? (p.span ? trimText(p.text, p.span, a, fps, p.edge, dt) : null) : moveText(p.text, fps, dt)
  const textEditLabel = (p: TextPress): string =>
    p.item ? (p.edge ? (p.item.occ !== undefined ? 'Appearance length' : 'Block length') : p.item.occ !== undefined ? 'Move appearance' : 'Move block') : p.edge ? 'Trim text' : 'Move text'

  const textPointerDown = (e: React.PointerEvent<HTMLDivElement>, x: number, y: number): void => {
    const row = textRows[textRowAt(y)]
    if (!row) return
    const t = textById.get(row.text)
    if (x < LABEL_W) {
      if (!row.sub && t && expandable(t)) toggleExpanded(row.text)
      selectLayer(row.text)
      return
    }
    const el = scroller.current!
    el.setPointerCapture(e.pointerId)
    const press = textPress(row, x)
    const hit = textHit(row, x)
    textFocus.current = true
    if (press || hit !== null) {
      selectLayer(row.text)
      clearSelection()
      selectMusic(null)
      const it = press ? press.item : hit !== null && hit >= 0 ? row.items[hit] : null
      focusTextItem(it ? { text: row.text, ...(it.occ !== undefined ? { occ: it.occ } : { block: it.block }) } : null)
      // A drag (or a click) is decided on the first moves; locked texts, fixed items and Quick Mode only select.
      if (press && (press.edge || textEdit(press, 0))) drag.current = { kind: 'text', id: `${++dragIds}`, press, x, moved: false, snapAt: null }
      requestDraw()
      return
    }
    drag.current = { kind: 'scrub' }
    seek(timeAt(x))
  }
  const textHover = (x: number, y: number): { cursor: string; tip: string } => {
    const row = textRows[textRowAt(y)]
    const t = row && textById.get(row.text)
    if (!row || !t) return { cursor: 'default', tip: '' }
    if (x < LABEL_W)
      return {
        cursor: 'pointer',
        tip: [t.name, !row.sub && expandable(t) ? `Click to ${expanded.has(t.id) ? 'hide' : 'show'} its ${isScheduled(t) ? 'appearances' : 'blocks'}` : '', t.locked ? LOCK_TIP : ''].filter(Boolean).join('\n')
      }
    const hit = textHit(row, x)
    const press = textPress(row, x)
    if (hit === null && !press) return { cursor: 'col-resize', tip: 'Click or drag to move the playhead' }
    const movable = !!press && !press.edge && !!textEdit(press, 0)
    const range = (f0: number, f1: number): string => `${formatTime(f0 / fps)}–${formatTime(f1 / fps)} (${((f1 - f0) / fps).toFixed(2)} s)`
    const lines: string[] = [`${t.kind === 'title' ? 'Title' : 'Script'}: ${t.name}${t.hidden ? ' (hidden)' : ''}`]
    if (hit !== null && hit >= 0) {
      const it = row.items[hit]
      if (it.occ !== undefined) lines.push(`${occLabel(it.occ, a)}: ${range(it.f0, it.f1)}${it.skipped ? ' · skipped' : ''}${it.changed ? ' · changed for this appearance only' : ''}`)
      else if (it.block !== undefined) lines.push(`Block ${it.block + 1}: ${range(it.f0, it.f1)}`, `“${(t.blocks[it.block]?.text ?? '').slice(0, 80)}”`)
    } else if (row.span) lines.push(range(row.span.f0, row.span.f1), ruleText(t, row))
    if (t.locked) lines.push(LOCK_TIP)
    const what = row.sub ? (isScheduled(t) ? 'only this appearance' : 'this block') : 'the whole text'
    lines.push(
      press?.edge
        ? `Drag to change the length of ${what}`
        : movable
          ? `Click to select (the Text panel shows it) · drag to move ${what}${row.sub ? '' : ' · drag an end to change its length'}`
          : `Click to select (the Text panel shows it)${t.locked ? '' : row.sub && !isScheduled(t) ? ' · drag its end to change its length' : ''}`
    )
    return { cursor: press?.edge ? 'ew-resize' : movable ? 'grab' : 'pointer', tip: lines.filter(Boolean).join('\n') }
  }

  /** Right-click in the text band: what can be done to this text (and to one appearance of it). */
  const textMenu = (x: number, y: number, at: { x: number; y: number }, ask: (heading: string, value: string, placeholder: string, hint: string, onApply: (text: string) => void) => void): void => {
    const row = textRows[textRowAt(y)]
    const t = row && store.getState().project.arrangement.texts?.find((x) => x.id === row.text)
    if (!row || !t) return
    selectLayer(t.id)
    clearSelection()
    selectMusic(null)
    textFocus.current = true
    const hit = x > LABEL_W ? textHit(row, x) : null
    const it = hit !== null && hit >= 0 ? row.items[hit] : null
    focusTextItem(it ? { text: t.id, ...(it.occ !== undefined ? { occ: it.occ } : { block: it.block }) } : null)
    const locked = !!t.locked
    const why = locked ? 'Unlock it first (an editing lock, not password protection)' : undefined
    const items: MenuItem[] = []
    if (it?.occ !== undefined && editable) {
      const occ = it.occ
      const ov = t.schedule?.overrides?.[occ]
      items.push(
        {
          label: it.skipped ? 'Show this appearance again' : 'Delete this appearance (skip it)',
          disabled: locked,
          title: why ?? 'Only this appearance; the text and its other appearances stay',
          onSelect: () => setText(t.id, { schedule: overrideOccurrence(t, occ, { skip: it.skipped ? undefined : true }).schedule }, it.skipped ? 'Show appearance' : 'Skip appearance')
        },
        {
          label: 'Reset this appearance',
          disabled: locked || !ov,
          title: why ?? (ov ? 'Back to the repeating settings' : 'It follows the repeating settings'),
          onSelect: () => setText(t.id, { schedule: overrideOccurrence(t, occ, null).schedule }, 'Reset appearance')
        },
        { separator: true, label: '' }
      )
    }
    const canSplit = editable && !!splitText(t, a, fps, Math.round(playhead.current * fps), 'x')
    if (editable)
      items.push(
        {
          label: 'Split at the playhead',
          disabled: !canSplit,
          title: canSplit
            ? 'Two texts that show exactly as now, the second from the playhead'
            : (why ?? (isScheduled(t) || t.loop || (t.repeat ?? 1) > 1 ? 'Repeating and looping texts can’t be split; change one appearance instead' : 'Move the playhead inside the text first')),
          shortcut: 'S',
          onSelect: () => splitTextAt(t.id, playhead.current)
        },
        { label: 'Duplicate', title: 'An unlocked copy over the other texts', onSelect: () => duplicateTextById(t.id) },
        { label: t.hidden ? 'Show' : 'Hide', title: t.hidden ? 'Show it again in the preview and export' : 'Hide it in the preview and export (it is kept)', onSelect: () => setText(t.id, { hidden: t.hidden ? undefined : true }, t.hidden ? 'Show text' : 'Hide text') },
        {
          label: locked ? 'Unlock for editing' : 'Lock for editing',
          title: 'An editing lock stops changes and dragging by mistake. It is not password protection.',
          onSelect: () => setText(t.id, { locked: locked ? undefined : true }, locked ? 'Unlock text' : 'Lock text')
        },
        { label: 'Rename…', disabled: locked, title: why, onSelect: () => ask('Name of the text', t.name, 'Text', 'Shown in the timeline and the Text panel', (name) => setText(t.id, { name: name.trim() || t.name }, 'Rename text')) }
      )
    if (expandable(t)) items.push({ label: expanded.has(t.id) ? `Hide its ${isScheduled(t) ? 'appearances' : 'blocks'}` : `Show its ${isScheduled(t) ? 'appearances' : 'blocks'}`, onSelect: () => toggleExpanded(t.id) })
    if (editable)
      items.push(
        { separator: true, label: '' },
        { label: `Delete the text “${t.name}”`, disabled: locked, title: why ?? 'The whole text with every appearance (Undo brings it back)', shortcut: it?.occ === undefined ? 'Delete' : undefined, onSelect: () => removeText(t.id) }
      )
    setMenu({ ...at, items })
  }

  // ---- Overlays band ----
  /** What a press at `x` in an overlay row hits: an edge that can be dragged, the bar, or nothing. */
  const ovHit = (row: LayerRow, x: number): { edge: 'start' | 'end' | null } | null => {
    if (!row.span) return null
    const l = layerById.get(row.layer)
    if (editable && l && !l.locked) {
      if (Math.abs(xOf(row.span.f1 / fps) - x) <= EDGE_PX) return { edge: 'end' }
      if (Math.abs(xOf(row.span.f0 / fps) - x) <= EDGE_PX) return { edge: 'start' }
    }
    const f = Math.floor(timeAt(x) * fps + 1e-6)
    return f >= row.span.f0 && f < row.span.f1 ? { edge: null } : null
  }
  const ovEdit = (l: Layer, row: LayerRow, edge: 'start' | 'end' | null, dt: number): Partial<Layer> | null =>
    edge ? trimLayer(l, row, fps, edge, dt) : moveLayer(l, row, fps, dt)
  const ovPointerDown = (e: React.PointerEvent<HTMLDivElement>, x: number, y: number): void => {
    const row = ovRows[ovRowAt(y)]
    if (!row) return
    if (x < LABEL_W) {
      selectLayer(row.layer)
      return
    }
    const el = scroller.current!
    el.setPointerCapture(e.pointerId)
    const hit = ovHit(row, x)
    if (hit) {
      selectLayer(row.layer)
      clearSelection()
      selectMusic(null)
      // The stored layer (not the effective arrangement's copy) is what the drag edits.
      const l = store.getState().project.arrangement.layers?.find((x) => x.id === row.layer)
      if (editable && l && ovEdit(l, row, hit.edge, 0)) drag.current = { kind: 'layer', id: `${++dragIds}`, layer: l, row, edge: hit.edge, x, moved: false, snapAt: null }
      requestDraw()
      return
    }
    drag.current = { kind: 'scrub' }
    seek(timeAt(x))
  }
  const ovHover = (x: number, y: number): { cursor: string; tip: string } => {
    const row = ovRows[ovRowAt(y)]
    const l = row && layerById.get(row.layer)
    if (!row || !l) return { cursor: 'default', tip: '' }
    const where =
      l.target === 'clip'
        ? 'On a clip: it moves with the clip and stays inside it'
        : l.target === 'panel'
          ? `On panel ${(l.panel ?? 0) + 1} of its scene: it moves with the scene and stays inside it`
          : l.scene !== undefined
            ? 'Over the whole picture in its scene: it moves with the scene and stays inside it'
            : 'Over the whole picture'
    if (x < LABEL_W) return { cursor: 'pointer', tip: [`Overlay: ${l.name}`, where, l.locked ? LOCK_TIP : ''].filter(Boolean).join('\n') }
    const hit = ovHit(row, x)
    if (!hit) return { cursor: 'col-resize', tip: row.span ? 'Click or drag to move the playhead' : `${l.name}: not shown (its ${l.target === 'clip' ? 'clip' : 'scene'} is gone)` }
    const s = row.span!
    const movable = editable && !hit.edge && !!moveLayer(l, row, fps, 0)
    const lines = [
      `Overlay: ${l.name}${l.hidden ? ' (hidden)' : ''}`,
      `${formatTime(s.f0 / fps)}–${formatTime(s.f1 / fps)} (${((s.f1 - s.f0) / fps).toFixed(2)} s)`,
      where,
      l.locked ? LOCK_TIP : '',
      hit.edge
        ? `Drag to change when it ${hit.edge === 'start' ? 'starts (its end stays)' : 'ends'}`
        : movable
          ? 'Click to select (the Overlays panel shows it) · drag to move it · drag an end to change its length'
          : `Click to select (the Overlays panel shows it)${editable && !l.locked ? ' · drag an end to change its length' : ''}`
    ]
    return { cursor: hit.edge ? 'ew-resize' : movable ? 'grab' : 'pointer', tip: lines.filter(Boolean).join('\n') }
  }

  // ---- Backgrounds band ----
  const bgTargetOf = (scope: string): BgTarget => (scope === 'project' ? { level: 'project' } : { level: 'scene', scene: scope })
  /** The rule a scope sets now (stored project), when it sets one. */
  const bgRuleAt = (scope: string): BackgroundRule | undefined => {
    const p = store.getState().project
    const s = scope === 'project' ? p.render.effects?.background : p.arrangement.scenes.find((x) => x.id === scope)?.effects?.background
    return s?.mode === 'override' && s.value ? s.value : undefined
  }
  /** The blocks of the layer row at `y` (open group), or the lowest drawn layer's when the group is folded. */
  const bgBlocksAt = (y: number): BandBlock[] => (bgOpen ? (bgBand.rows[bgLayerAt(y)]?.blocks ?? []) : bgBand.blocks)
  const bgAt = (x: number, y: number): BandBlock | null => bandBlockAt(bgBlocksAt(y), Math.floor(timeAt(x) * fps + 1e-6))
  /** A block starting within a few pixels of `x` (not at the montage start). */
  const bgEdgeAt = (x: number, y: number): BandBlock | null => {
    const blocks = bgBlocksAt(y)
    const f = timeAt(x) * fps
    const tol = (EDGE_PX / pps) * fps
    for (let i = bandIndexAfter(blocks, f - tol); i < blocks.length && blocks[i].f0 <= f + tol; i++) {
      if (blocks[i].f0 > 0 && Math.abs(xOf(blocks[i].f0 / fps) - x) <= EDGE_PX) return blocks[i]
    }
    return null
  }
  const sceneTitle = (i: number): string => scenes?.[i]?.label ?? `Scene ${i + 1}`
  const scopeTitle = (scope: string): string => {
    if (scope === 'project') return 'Montage background'
    const i = a.scenes.findIndex((s) => s.id === scope)
    return `Own background of ${i >= 0 ? sceneTitle(i) : 'a scene'}`
  }
  /** Opens the background card of a scope in Effects (expanding the section). */
  const openBackground = (t: BgTarget): void => {
    focusBackground(t)
    openSection('effects', '.bg-card')
  }
  const colourInput = useRef<HTMLInputElement>(null)
  const colourApply = useRef<((c: string) => void) | null>(null)
  const pickColour = (value: string, apply: (c: string) => void): void => {
    const el = colourInput.current
    if (!el) return
    el.value = value
    colourApply.current = apply
    el.click()
  }

  /** The stored layers of a scope, bottom first (a scene that inherits shows the montage's). */
  const bgStackOf = (scope: string): BackgroundRule[] => {
    const p = store.getState().project
    const own = scope === 'project' ? p.render.effects?.background : p.arrangement.scenes.find((x) => x.id === scope)?.effects?.background
    return scope === 'project' || (own && own.mode !== 'inherit') ? layerList(own) : layerList(p.render.effects?.background)
  }
  const [bgAsk, setBgAsk] = useState<{ kind: 'delete'; scope: string; k: number } | { kind: 'reset'; scope: string } | null>(null)
  const layerCall = (label: string, call: Parameters<typeof bgLayerOp>[1], coalesce?: string): void => {
    if (!editable) return
    const err = bgLayerOp(label, call, coalesce)
    if (err) setPanelNote(err)
  }
  const setLayerExpanded = (ks: number[], open: boolean): void => {
    const keys = new Set(ks.map(bgKey))
    patchTimelineView({ expanded: open ? [...new Set([...tv.expanded, ...keys])] : tv.expanded.filter((id) => !keys.has(id)) })
  }
  const allLayers = (): number[] => Array.from({ length: bgCount }, (_, k) => k)
  /** The group's dropdown: add layers, expand or collapse them all, reset. */
  const bgGroupMenu = (at: { x: number; y: number }, scope = 'project'): void => {
    const list = bgStackOf(scope)
    const full = list.length >= MAX_BG_LAYERS
    const why = full ? `A scope holds at most ${MAX_BG_LAYERS} background layers.` : 'Adds a layer on top of the others'
    const openAll = allLayers().every((k) => tv.expanded.includes(bgKey(k)))
    setMenu({
      ...at,
      items: [
        { label: 'Add colour layer…', disabled: !editable || full, title: why, onSelect: () => pickColour('#808080', (c) => layerCall('Add background layer', { op: 'background.addLayer', args: { scope, color: c } })) }, // design-check-allow: default colour of a new saved layer
        {
          label: 'Add picture or video layer…',
          disabled: !editable || full,
          title: why,
          onSelect: () => void pickBackgroundFiles(false).then(({ items }) => setPanelNote(bgAddMediaLayer(scope, items)))
        },
        {
          label: 'Add set of pictures or videos…',
          disabled: !editable || full,
          title: `${why}; one of the files is picked per scene`,
          onSelect: () => void pickBackgroundFiles(true).then(({ items }) => setPanelNote(bgAddMediaLayer(scope, items)))
        },
        { separator: true, label: '' },
        ...[...SPLIT_PRESETS, 'panels' as const].map((preset) => ({
          label: `Split background: ${preset === 'panels' ? 'match panel layout' : SPLIT_LABELS[preset]}`,
          disabled: !editable || list.length + (preset === 'panels' ? 1 : presetAreas(preset).length - 1) > MAX_BG_LAYERS,
          title: 'The background (its first layer) becomes the first area; a colour layer is added for each other area',
          onSelect: () => layerCall('Split background', { op: 'background.split', args: { scope, preset } })
        })),
        { separator: true, label: '' },
        { label: 'Expand all layers', disabled: openAll, title: 'Taller rows with thumbnails (view only)', onSelect: () => setLayerExpanded(allLayers(), true) },
        { label: 'Collapse all layers', disabled: !tv.expanded.some((id) => id.startsWith('bg:')), onSelect: () => setLayerExpanded(allLayers(), false) },
        { separator: true, label: '' },
        { label: 'Reset backgrounds…', disabled: !editable || !(list.length || bgRuleAt(scope)), title: 'Removes every layer: the base colour shows again', onSelect: () => setBgAsk({ kind: 'reset', scope }) }
      ]
    })
  }
  /** A layer's menu (row label or block): show, lock, opacity, blend, name, order, expand, delete. */
  const bgLayerMenu = (k: number, scope: string, at: { x: number; y: number }): void => {
    const list = bgStackOf(scope)
    const rule = list[k]
    if (!rule) return bgGroupMenu(at, scope)
    selectBgLayer(k)
    const off = !editable || !!rule.locked
    const locked = 'This layer is locked: unlock it first'
    const op = layerOpacity(rule)
    const set = (label: string, args: Record<string, unknown>, coalesce?: string): void => layerCall(label, { op: 'background.setLayer', args: { scope, index: k, ...args } }, coalesce)
    const opened = tv.expanded.includes(bgKey(k))
    setMenu({
      ...at,
      items: [
        { label: rule.enabled === false ? 'Show layer' : 'Hide layer', disabled: off, title: off && rule.locked ? locked : 'Hidden layers are kept but not drawn', onSelect: () => set(rule.enabled === false ? 'Show background layer' : 'Hide background layer', { enabled: rule.enabled === false }) },
        { label: rule.locked ? 'Unlock layer' : 'Lock layer', disabled: !editable, title: 'A locked layer cannot be changed, moved or removed', onSelect: () => set(rule.locked ? 'Unlock background layer' : 'Lock background layer', { locked: !rule.locked }) },
        { separator: true, label: '' },
        ...[1, 0.75, 0.5, 0.25].map((v) => ({ label: `${Math.abs(op - v) < 0.005 ? '✓ ' : '   '}Opacity ${Math.round(v * 100)}%`, disabled: off, title: off && rule.locked ? locked : undefined, onSelect: () => set('Background layer opacity', { opacity: v }) })),
        {
          label: 'Opacity…',
          disabled: off,
          title: off && rule.locked ? locked : 'A percentage from 0 to 100',
          onSelect: () =>
            setPrompt({
              ...at,
              heading: 'Layer opacity (%)',
              value: String(Math.round(op * 100)),
              placeholder: '100',
              hint: '0 hides it, 100 covers what is under it',
              onApply: (t) => {
                const n = Number(t.replace('%', '').trim())
                if (Number.isFinite(n)) set('Background layer opacity', { opacity: Math.max(0, Math.min(100, n)) / 100 })
              }
            })
        },
        { separator: true, label: '' },
        ...BLEND_MODES.map((m) => ({ label: `${layerBlend(rule) === m ? '✓ ' : '   '}Blend: ${m}`, disabled: off, title: off && rule.locked ? locked : 'How the layer mixes with the layers under it', onSelect: () => set('Background layer blend', { blend: m }) })),
        { separator: true, label: '' },
        {
          label: 'Rename layer…',
          disabled: off,
          onSelect: () => setPrompt({ ...at, heading: 'Name of the layer', value: rule.name ?? '', placeholder: layerName(undefined, k), hint: 'Empty brings back the automatic name', onApply: (t) => set('Rename background layer', { name: t.trim() || ' ' }) })
        },
        { label: 'Move layer up', disabled: off || k >= list.length - 1, onSelect: () => layerCall('Move background layer', { op: 'background.moveLayer', args: { scope, from: k, to: k + 1 } }) },
        { label: 'Move layer down', disabled: off || k <= 0, onSelect: () => layerCall('Move background layer', { op: 'background.moveLayer', args: { scope, from: k, to: k - 1 } }) },
        { label: opened ? 'Collapse layer' : 'Expand layer', title: 'A taller row with thumbnails (view only)', onSelect: () => setLayerExpanded([k], !opened) },
        { label: 'Edit in Properties', onSelect: () => openBackground(bgTargetOf(scope)) },
        { separator: true, label: '' },
        { label: 'Delete layer…', disabled: off, title: off && rule.locked ? locked : undefined, onSelect: () => setBgAsk({ kind: 'delete', scope, k }) }
      ]
    })
  }
  /** A press on a layer's label: eye, lock, or select (and drag to reorder). */
  const bgLabelDown = (e: React.PointerEvent<HTMLDivElement>, x: number, y: number): void => {
    const k = bgLayerAt(y)
    const rule = k >= 0 ? bgList[k] : undefined
    if (!rule) return
    const call = (label: string, args: Record<string, unknown>): void => layerCall(label, { op: 'background.setLayer', args: { scope: 'project', index: k, ...args } })
    if (x < 14) return call(rule.enabled === false ? 'Show background layer' : 'Hide background layer', { enabled: rule.enabled === false })
    if (x < 28) return call(rule.locked ? 'Unlock background layer' : 'Lock background layer', { locked: !rule.locked })
    selectBgLayer(k)
    openBackground({ level: 'project' })
    if (!editable || rule.locked || bgList.length < 2) return
    // Drag to another row: the layer takes that row's place (one move, one undo step, on release).
    const el = scroller.current!
    const y0 = e.clientY
    let to = k
    el.setPointerCapture(e.pointerId)
    const move = (m: PointerEvent): void => {
      const top = el.getBoundingClientRect().top
      const t = bgLayerAt(m.clientY - top)
      if (Math.abs(m.clientY - y0) >= DRAG_PX && t >= 0 && t < bgList.length) {
        to = t
        el.style.cursor = 'grabbing'
      }
    }
    const up = (): void => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.style.cursor = ''
      if (to !== k) {
        layerCall('Move background layer', { op: 'background.moveLayer', args: { scope: 'project', from: k, to } })
        selectBgLayer(to)
      }
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  const bgPointerDown = (e: React.PointerEvent<HTMLDivElement>, x: number, y: number): void => {
    if (x < LABEL_W) {
      if (bgOpen) bgLabelDown(e, x, y)
      else toggleBgGroup()
      return
    }
    const el = scroller.current!
    const edge = editable ? bgEdgeAt(x, y) : null
    const rule = edge && edge.layer === 0 ? bgRuleAt(edge.scope) : undefined
    clearSelection()
    selectMusic(null)
    if (edge && rule && draggableBoundary(edge, rule)) {
      el.setPointerCapture(e.pointerId)
      setBgSel(`${edge.scope}|${edge.unit}`)
      drag.current = { kind: 'bgshift', id: `${++dragIds}`, target: bgTargetOf(edge.scope), unit: edge.unit, at: edge.f0, original: rule, x, moved: false, snapAt: null }
      return
    }
    const b = bgAt(x, y)
    if (!b) {
      el.setPointerCapture(e.pointerId)
      drag.current = { kind: 'scrub' }
      seek(timeAt(x))
      return
    }
    setBgSel(`${b.scope}|${b.unit}`)
    selectBgLayer(b.layer)
    openBackground(bgTargetOf(b.scope))
  }

  const bgHover = (x: number, y: number): { cursor: string; tip: string } => {
    if (x < LABEL_W) {
      if (!bgOpen) return { cursor: 'pointer', tip: 'Backgrounds, folded: the strip shows all layers together. Click to unfold the layers.' }
      const k = bgLayerAt(y)
      const rule = k >= 0 ? bgList[k] : undefined
      if (!rule) return { cursor: 'default', tip: 'No background layer: the base colour shows. Add one from the ⋯ menu of the Backgrounds header.' }
      if (x < 14) return { cursor: 'pointer', tip: rule.enabled === false ? 'Hidden. Click to show this layer.' : 'Click to hide this layer (it is kept, just not drawn).' }
      if (x < 28) return { cursor: 'pointer', tip: rule.locked ? 'Locked. Click to unlock this layer.' : 'Click to lock this layer against changes.' }
      return {
        cursor: editable && !rule.locked && bgList.length > 1 ? 'grab' : 'pointer',
        tip: [`${layerName(rule, k)} · ${Math.round(layerOpacity(rule) * 100)}% · ${layerBlend(rule)}`, 'Click to edit it in Properties · drag to another row to reorder · right-click for more'].join('\n')
      }
    }
    const edge = bgEdgeAt(x, y)
    if (edge && edge.layer === 0) {
      const rule = bgRuleAt(edge.scope)
      if (editable && draggableBoundary(edge, rule))
        return { cursor: 'ew-resize', tip: 'Drag to move this change of background (less than half an interval either way; Alt: no snapping). Click to open its settings.' }
      if (edge.unit.startsWith('c:')) return { cursor: 'default', tip: 'This background changes when a panel changes clip: trim or move that clip to move the change.' }
      if (edge.unit === edge.sceneId && edge.f0 === Math.round(a.scenes[edge.scene].start * fps)) return { cursor: 'default', tip: 'A background per scene starts and ends with its scene.' }
    }
    const b = bgAt(x, y)
    if (!b) return { cursor: 'col-resize', tip: 'Click or drag to move the playhead' }
    const rule = b.layer === 0 ? bgRuleAt(b.scope) : undefined
    const o = rule?.overrides?.[b.unit]
    const item = b.source?.kind === 'media' ? extra.get(b.source.sourceId) : undefined
    const what = !b.source
      ? 'None: the base colour shows'
      : b.source.kind === 'color'
        ? `Colour ${b.source.color}`
        : item
          ? `${displayTitle(item)}${item.missing ? ' (missing)' : thumbFor(item.path, requestDraw) === 'locked' ? ' (locked)' : ''}`
          : 'Missing file (shows the base colour)'
    const card = !rule && b.scope !== 'project' && a.scenes[b.scene]?.card
    const unit = rule && (rule.pick !== 'single' || rule.unit) ? (/^i\d+$/.test(b.unit) ? `Every ${rule.interval ?? BG_INTERVAL} s (part ${Number(b.unit.slice(1)) + 1})` : b.unit.startsWith('c:') ? 'Until a panel changes clip' : 'One per scene') : ''
    const covered = bgBand.covered.some(([c0, c1]) => c0 < b.f1 && c1 > b.f0)
    const lines = [
      what,
      card ? 'Its own colour (inserted scene)' : scopeTitle(b.scope),
      `${formatTime(b.f0 / fps)}–${formatTime(b.f1 / fps)}${unit ? ` · ${unit}` : ''}`,
      o?.skip ? 'Skipped here' : o?.source ? 'Own background here' : '',
      o?.filter?.length ? `Own filter: ${o.filter.map((f) => FILTER_LABELS[f.name]).join(' + ')}` : '',
      covered ? 'Dimmed parts: the panels hide it there' : '',
      editable ? 'Click to open its settings · right-click for more' : 'Click to open its settings'
    ]
    return { cursor: 'pointer', tip: lines.filter(Boolean).join('\n') }
  }

  /** Right-click in the Backgrounds band: change this item, reshuffle, sound, open the settings. */
  const bgMenu = (x: number, y: number, at: { x: number; y: number }): void => {
    const b = bgAt(x, y)
    if (!b) return
    setBgSel(`${b.scope}|${b.unit}`)
    if (bgOpen && b.layer > 0) return bgLayerMenu(b.layer, b.scope, at)
    selectBgLayer(b.layer)
    const target = bgTargetOf(b.scope)
    const rule = bgRuleAt(b.scope)
    const o: BgItemOverride = rule?.overrides?.[b.unit] ?? {}
    const put = (next: BgItemOverride, what: string, coalesce?: string): void => {
      const now = bgRuleAt(b.scope)
      if (now) setBackground(target, what, { mode: 'override', value: withOverride(now, b.unit, next) }, coalesce ? { coalesce } : {})
    }
    const items: MenuItem[] = []
    if (editable && rule) {
      const colour = b.source?.kind === 'color' ? b.source.color : (rule.options.find((x) => x.kind === 'color') as { color: string } | undefined)?.color ?? project.render.background ?? '#000000' // design-check-allow: default of saved project data
      const only = 'Only this background item; the setting stays'
      items.push(
        { label: 'Use a colour here…', title: only, onSelect: () => pickColour(colour, (c) => put({ ...o, skip: undefined, source: { kind: 'color', color: c } }, 'Background colour here', `bg-colour:${b.scope}|${b.unit}`)) },
        {
          label: 'Use a file here…',
          title: `${only}. The file joins the project’s extra media.`,
          onSelect: () =>
            void pickBackgroundFiles(false).then(({ items: files }) => {
              const now = bgRuleAt(b.scope)
              if (files.length && now) setBackground(target, 'Background file here', (ids) => ({ mode: 'override', value: withOverride(now, b.unit, { ...o, skip: undefined, source: { kind: 'media', sourceId: ids[0] } }) }), { media: files })
            })
        }
      )
      if (o.source) items.push({ label: 'Back to the picked background', title: 'Drop this item’s own background', onSelect: () => put({ ...o, source: undefined }, 'Picked background here') })
      items.push(
        { label: o.skip ? 'Show this background again' : 'Skip this background (base colour)', title: only, onSelect: () => put({ ...o, skip: o.skip ? undefined : true }, o.skip ? 'Show background' : 'Skip background') },
        {
          label: 'Own filter…',
          title: 'A filter of its own for this background item instead of the setting’s',
          // A second menu in the same place (context menus have no submenus).
          onSelect: () =>
            setMenu({
              ...at,
              items: [
                { label: `${o.filter ? '' : '✓ '}The setting’s filters`, onSelect: () => put({ ...o, filter: undefined }, 'Background filter here') },
                { separator: true, label: '' },
                ...BG_FILTERS.map((f) => ({ label: `${o.filter?.[0]?.name === f ? '✓ ' : ''}${FILTER_LABELS[f]}`, onSelect: () => put({ ...o, filter: [{ name: f }] }, 'Background filter here') }))
              ]
            })
        }
      )
      if (bgRulePicks(rule))
        items.push(
          { label: 'Reshuffle this background', title: 'A new random or in-turn pick for this item (Undo brings the old one back)', onSelect: () => store.reshuffleEffects({ kind: 'background', units: [b.unit] }, 'Reshuffle background') },
          {
            label: 'Reshuffle this scene’s backgrounds',
            title: 'New picks for every background item of this scene',
            onSelect: () => store.reshuffleEffects({ kind: 'background', units: bgBand.blocks.filter((x) => x.scene === b.scene).map((x) => x.unit) }, 'Reshuffle scene backgrounds')
          }
        )
      const moving = rule.options.some((x) => x.kind === 'media' && extra.get(x.sourceId)?.kind !== 'image')
      if (moving)
        items.push({
          label: rule.sound ? 'Mute its sound' : 'Play its sound',
          title: 'The background video’s own sound (Sound section: Backgrounds strip)',
          onSelect: () => setBackground(target, rule.sound ? 'Background sound off' : 'Background sound on', { mode: 'override', value: { ...rule, sound: rule.sound ? undefined : true } })
        })
      items.push({ separator: true, label: '' })
    }
    if (bgOpen && editable) items.push({ label: 'Layer options…', title: 'Opacity, blend, show/hide, lock, order, delete', onSelect: () => bgLayerMenu(b.layer, b.scope, at) })
    items.push({ label: b.scope === 'project' ? 'Edit the montage background' : 'Edit this scene’s background', onSelect: () => openBackground(target) })
    if (b.scope !== 'project') items.push({ label: 'Edit the montage background', onSelect: () => openBackground({ level: 'project' }) })
    else if (editable) items.push({ label: 'Give this scene its own background', onSelect: () => openBackground({ level: 'scene', scene: b.sceneId }) })
    setMenu({ ...at, items })
  }

  /** The marker whose flag is under x on the ruler (the nearest within a few pixels). */
  const markerAt = (x: number): Marker | null => {
    let best: Marker | null = null
    let dist = 7
    for (const m of a.markers ?? []) {
      const d = Math.abs(xOf(m.t) - x)
      if (d <= dist) {
        dist = d
        best = m
      }
    }
    return best
  }
  /** Where a dragged marker lands: snapped to other markers, scene starts and the playhead within a few pixels. */
  const markerLanding = (id: string, t: number): number => {
    const points = [...markerSnapPoints(a.markers, id), playhead.current, ...a.scenes.map((s) => s.start), a.duration]
    return Math.max(0, Math.round(snapToPoints(t, points, 6 / pps) * 1000) / 1000)
  }
  const markerMenu = (m: Marker | null, t: number, at: { x: number; y: number }, ask: (heading: string, value: string, placeholder: string, hint: string, onApply: (text: string) => void) => void): void => {
    const say = (bad: string | null): void => {
      if (bad) setPanelNote(bad)
    }
    const items: MenuItem[] = []
    if (!m) {
      if (editable) items.push({ label: `Add marker here (${markerTime(t)})`, onSelect: () => say(addMarkerAt(t)) })
      items.push({ label: 'Markers…', onSelect: () => setMarkersOpen(true) })
      setMenu({ ...at, items })
      return
    }
    items.push({ label: 'Jump here', onSelect: () => seek(m.t) })
    if (editable) {
      items.push({ label: 'Rename…', onSelect: () => ask('Marker name', m.name, 'Marker', 'Shown on the ruler and as the chapter title.', (v) => say(setMarker(m.id, { name: v }, 'Rename marker'))) })
      items.push({ label: 'Note…', onSelect: () => ask('Marker note', m.note ?? '', 'Note', 'Kept in the project and in the exported list.', (v) => say(setMarker(m.id, { note: v }, 'Marker note'))) })
      for (const c of MARKER_COLORS) if (c !== m.color) items.push({ label: `Colour ${c}`, onSelect: () => say(setMarker(m.id, { color: c }, 'Marker colour')) })
      items.push({ label: 'Range to the playhead', onSelect: () => say(setMarker(m.id, { end: playhead.current }, 'Marker range')) })
      if (m.end !== undefined) items.push({ label: 'Make it a point', onSelect: () => say(setMarker(m.id, { clearEnd: true }, 'Marker range')) })
      items.push({ label: 'Delete marker', onSelect: () => say(removeMarker(m.id)) })
    }
    setMenu({ ...at, items })
  }
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    const el = scroller.current!
    const { x, y } = local(e)
    if (x > el.clientWidth || y > el.clientHeight) return
    el.focus()
    handleTimelinePointerDown(
      {
        editable,
        LABEL_W,
        showScenes,
        bgHdrY,
        blade,
        roll,
        zoom,
        pps,
        duration,
        a,
        model,
        spans: spansRef.current,
        music,
        selectedScenes,
        onSelectScenes,
        inAddRow,
        bottomGroupAt,
        inBottomHeader,
        inHdrBtn,
        inTexts,
        inOverlays,
        inMusic,
        inBg,
        inBgHdr,
        inPanelsHdr,
        inPanelsSummary,
        rulerH,
        rowAt,
        inJlBand,
        timeAt,
        xOf,
        joinNear,
        markerAt,
        musicAt,
        sceneEdgeAt,
        headerCtl,
        headerBtnAt,
        editLaneLock,
        editLaneTrack,
        laneFlagsAt,
        musicLaneFlags,
        blockAt,
        textPointerDown,
        ovPointerDown,
        bgPointerDown,
        addTrackMenu,
        addToGroup,
        toggleGroup,
        toggleBgGroup,
        togglePanels,
        toggleAllVideoGroups,
        addPanelFromTimeline,
        bgGroupMenu,
        editMix,
        editPanelSound,
        project,
        seek,
        selectMusic: selectMusicExpand,
        clearSelection,
        setSelection,
        getSelection,
        splitAt,
        setPanelNote,
        startStretch,
        setZoom,
        setRoll,
        holdLength,
        drag,
        textFocus,
        nextDragId: () => `${++dragIds}`
      },
      e,
      el,
      x,
      y
    )
  }

  /** Double-click on a clip: select it and put the playhead (and the preview) at its start. */
  const onDoubleClick = (e: React.MouseEvent<HTMLDivElement>): void => {
    const rect = scroller.current?.getBoundingClientRect()
    if (!rect) return
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    if (x < LABEL_W) {
      // Double-click on a panel's label: rename it.
      const lr = rowAt(y)
      if (editable && lr >= 0) {
        const row = lr
        setPrompt({ x: e.clientX, y: e.clientY, heading: `Name for panel ${row + 1}`, value: project.panels[row]?.name ?? '', placeholder: 'Panel name (empty clears)', hint: `Up to ${PANEL_NAME_MAX} characters`, onApply: (text) => renamePanel(row, text) })
      }
      return
    }
    const r = rowAt(y)
    if (r < 0) return
    const t = timeAt(x)
    if (spanAt(spansRef.current, t)) return
    const b = blockAt(model.rows[r], t)
    if (!b?.ref) return
    setSelection([b.key], b.key)
    seek(clipJumpTime(b.x0, timeline.videoDuration, fps))
  }

  /** The scene whose end edge is under `x` in the scene strip. */
  const sceneEdgeAt = (x: number): Scene | null => {
    let best: Scene | null = null
    let dist = EDGE_PX + 0.5
    for (const s of a.scenes) {
      const d = Math.abs(xOf(s.start + s.duration) - x)
      if (d < dist) {
        dist = d
        best = s
      }
    }
    return best
  }

  /**
   * Snapping for a scene edge drag: the playhead, other scene edges and the scene's clip edges as
   * they were at drag start, and whole seconds of the scene's length.
   */
  const stretchSnap = (snap0: Arrangement, id: string, t: number): { t: number; at: number | null } => {
    const s = snap0.scenes.find((x) => x.id === id)
    if (!snap || !s) return { t, at: null }
    const tol = SNAP_PX / pps
    let best = tol
    let hit: number | null = null
    const consider = (v: number): void => {
      if (Math.abs(v - t) < best) {
        best = Math.abs(v - t)
        hit = v
      }
    }
    consider(playhead.current)
    for (const o of snap0.scenes) if (o.id !== id) consider(o.start + o.duration)
    for (const p of s.panels) for (const c of p.clips) consider(s.start + c.start + c.duration - p.offset)
    consider(s.start + Math.max(1, Math.round(t - s.start)))
    return hit === null ? { t, at: null } : { t: hit, at: hit }
  }

  const joinNear = (x: number, y: number, r: number): JoinMark | null => {
    const row = r >= 0 ? r : showScenes && y >= rulerH && y < bgHdrY ? -1 : null
    if (row === null) return null
    let best: JoinMark | null = null
    let dist = 6
    for (const j of model.joins) {
      if (j.row !== row) continue
      const d = Math.abs(xOf(j.at) - x)
      if (d < dist) {
        dist = d
        best = j
      }
    }
    return best
  }

  const hover = (x: number, y: number): void => {
    const el = scroller.current!
    const { cursor, tip } = resolveTimelineHover(
      {
        rulerH,
        LABEL_W,
        linkAxis,
        editable,
        showScenes,
        bgHdrY,
        bgOpen,
        panelsOpen,
        roll,
        project,
        a,
        model,
        spans: spansRef.current,
        selectedScenes,
        onSelectScenes,
        inTexts,
        inOverlays,
        inBg,
        inBgHdr,
        inPanelsHdr,
        inPanelsSummary,
        inMusic,
        inBottomHeader,
        bottomGroupAt,
        textHover,
        ovHover,
        bgHover,
        rowAt,
        joinNear,
        markerAt,
        musicAt,
        sceneEdgeAt,
        headerCtl,
        headerBtnAt,
        laneFlagsAt,
        musicLaneFlags,
        timeAt,
        xOf
      },
      x,
      y
    )
    el.style.cursor = cursor
    if (el.title !== tip) el.title = tip
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const { x, y } = local(e)
    const d = drag.current
    placeHover(d ? null : x, y)
    if (!d) return hover(x, y)
    const el = scroller.current!
    applyTimelinePointerDrag(
      {
        LABEL_W,
        pps,
        roll,
        spans: spansRef.current,
        model,
        drag,
        timeAt,
        rowAt,
        snapTime,
        seek,
        markerLanding,
        requestDraw,
        moveTarget,
        allRefs,
        a,
        getSelection,
        setSelection,
        trimDrag,
        slipDrag,
        jlDrag,
        textEdit,
        textEditLabel,
        editTextFields,
        ovEdit,
        setLayer,
        moveBoundary,
        setBackground,
        stretchSnap,
        stretchDrag,
        trimMusicDrag,
        firstAfter,
        refKey,
        fps
      },
      el,
      d,
      x,
      y,
      e
    )
    requestDraw()
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    drag.current = null
    scroller.current?.releasePointerCapture(e.pointerId)
    if (holdLength.current) {
      holdLength.current = 0
      setView((v) => ({ ...v }))
    }
    if (!d) return
    const { x, y } = local(e)
    if (d.kind === 'marker') {
      if (d.moved && editable) {
        const bad = moveMarker(d.id, d.to)
        if (bad) setPanelNote(bad)
      } else seek(d.from)
      requestDraw()
    } else if (d.kind === 'press') select(d.block, d.ctrl, d.shift)
    else if (d.kind === 'slip' && !d.moved) select(d.block, false, false)
    else if (d.kind === 'trim' && d.join) setSelection([d.join], d.join)
    else if (d.kind === 'bgshift' && !d.moved) openBackground(d.target)
    else if (d.kind === 'stretch') {
      setZoom(d.zoom)
      if (!d.moved) d.click()
    } else if (d.kind === 'move' && d.target) moveSelection(d.refs, d.target)
    else if (d.kind === 'marquee' && !d.moved) {
      if (!d.base.size) clearSelection()
      seek(d.t0)
    }
    hover(x, y)
    requestDraw()
  }

  // ---- Right-click: titles ----
  // Media dropped on a panel row (G6): a chooser at the drop point says where it goes. Dropped on a clip the default is
  // "Replace this clip"; on the row's label it is "Add to the whole panel"; the last choice is remembered for the session.
  const lib = useLibrary()
  const onDragOver = (e: React.DragEvent<HTMLDivElement>): void => {
    if (editable && isPointEditDrag(e.dataTransfer)) {
      e.preventDefault()
      const rect = scroller.current!.getBoundingClientRect()
      const row = rowAt(e.clientY - rect.top)
      const payload = readPointEditDrag(e.dataTransfer)
      e.dataTransfer.dropEffect = row >= 0 && payload ? 'copy' : 'none'
      if (payload && row >= 0) {
        const t = timeAt(e.clientX - rect.left)
        const preview = previewGhostAt(project, payload.mediaId, payload.mode, row, t)
        if (preview.ok) setPointEditGhost(preview.ghost)
        else setPointEditGhost(null)
        requestDraw()
      }
      return
    }
    if (editable && isEffectDrag(e.dataTransfer)) {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'copy'
      return
    }
    if (!editable || !draggedNow(e.dataTransfer)) return
    e.preventDefault()
    const rect = scroller.current!.getBoundingClientRect()
    e.dataTransfer.dropEffect = rowAt(e.clientY - rect.top) >= 0 ? 'copy' : 'none'
  }
  const onDrop = (e: React.DragEvent<HTMLDivElement>): void => {
    if (editable && isPointEditDrag(e.dataTransfer)) {
      e.preventDefault()
      const rect = scroller.current!.getBoundingClientRect()
      const row = rowAt(e.clientY - rect.top)
      const payload = readPointEditDrag(e.dataTransfer)
      if (!payload || row < 0) {
        cancelPointEditPreview()
        return
      }
      const t = timeAt(e.clientX - rect.left)
      // Park program In at the drop time so 3-point insert/overwrite land where the ghost showed.
      setProgramIn(t, project.render.fps)
      const err = commitPointEdit(payload.mode, payload.mediaId, row)
      if (err) setPanelNote(err)
      endPointEditDrag()
      requestDraw()
      return
    }
    const fx = editable ? droppedEffect(e.dataTransfer) : null
    if (fx) {
      e.preventDefault()
      const rect = scroller.current!.getBoundingClientRect()
      const x = e.clientX - rect.left
      const row = rowAt(e.clientY - rect.top)
      const a = project.arrangement
      const at = x > LABEL_W ? sceneAt(a, timeAt(x)) : null
      const lane = at && row >= 0 ? at.scene.panels.find((q) => q.index === row) : undefined
      const owner = at && lane ? at.scene.panels.find((q) => q.id === (laneOf(a, at.scene.id, lane.id) ?? '')) : undefined
      if (!at || !owner) return setPanelNote('Drop the effect on a clip')
      const local = timeAt(x) - at.scene.start + owner.offset
      const clip = owner.clips.find((c) => local >= c.start - 1e-9 && local < c.start + c.duration - 1e-9)
      if (!clip) return setPanelNote('Drop the effect on a clip')
      const target: ClipRef = { scene: at.scene.id, panel: owner.id, clip: clip.id }
      const picked = selectedRefs()
      const refs = picked.some((r) => refKey(r) === refKey(target)) ? picked : [target]
      applyToRefs(refs, effectFields(fx), fx.type === 'filter' ? 'Apply filter' : 'Apply transition')
      return
    }
    // Named subclip: insert one trimmed clip (trimIn + span), refuse missing/protected like media drag.
    const sub = editable ? droppedSubclip(e.dataTransfer) : null
    if (sub) {
      e.preventDefault()
      endDrag()
      const rect = scroller.current!.getBoundingClientRect()
      const x = e.clientX - rect.left
      const row = rowAt(e.clientY - rect.top)
      const a = project.arrangement
      const onLabel = x < LABEL_W
      const at = sceneAt(a, onLabel ? playhead.current : timeAt(x))
      const cell = at && row >= 0 ? at.scene.panels.find((q) => q.index === row) : undefined
      const lane = at && cell ? at.scene.panels.find((q) => q.id === (laneOf(a, at.scene.id, cell.id) ?? '')) : undefined
      if (!at || !cell || !lane) return
      const local = (onLabel ? playhead.current : timeAt(x)) - at.scene.start + lane.offset
      const shown = lane.clips.find((c) => local >= c.start - 1e-9 && local < c.start + c.duration - 1e-9)
      const resolved = resolveSubclipDrop(sub, project, mediaProblem)
      if (!resolved.ok) return setPanelNote(resolved.why)
      if (!applySubclipDrop({ scene: at.scene.id, panel: lane.id, before: shown?.id ?? null }, resolved)) {
        setPanelNote('Could not place that subclip here')
      }
      return
    }
    const pl = droppedItems(e.dataTransfer)
    if (!editable || !pl) return
    e.preventDefault()
    endDrag()
    const rect = scroller.current!.getBoundingClientRect()
    const x = e.clientX - rect.left
    const row = rowAt(e.clientY - rect.top)
    const a = project.arrangement
    const onLabel = x < LABEL_W
    const at = sceneAt(a, onLabel ? playhead.current : timeAt(x))
    const cell = at && row >= 0 ? at.scene.panels.find((q) => q.index === row) : undefined
    const lane = at && cell ? at.scene.panels.find((q) => q.id === (laneOf(a, at.scene.id, cell.id) ?? '')) : undefined
    if (!at || !cell || !lane) return
    const local = (onLabel ? playhead.current : timeAt(x)) - at.scene.start + lane.offset
    const shown = lane.clips.find((c) => local >= c.start - 1e-9 && local < c.start + c.duration - 1e-9)
    const use = resolveDragItems(pl, project, lib?.assets ?? [], mediaProblem)
    if (!use.items.length) return setPanelNote(use.why ?? 'Nothing here can go into a panel')
    const cfg = project.panels[lane.index]
    const lengths = use.items.map((m) => itemDuration(m, project.render, cfg))
    const target = { scene: at.scene.id, lane: lane.id, laneIndex: lane.index, clip: shown?.id ?? null, same: !!shown && shown.sourceId === use.items[0].id }
    const panelWhy = at.scene.card ? 'An inserted scene has no panel media to add to' : panelAddRefusal(project, lane.index)
    const items: MenuItem[] = dropChoices(onLabel ? 'row' : 'clip', lastDropScope()).map((s, i) => {
      const why = s === 'panel' ? panelWhy : s === 'clip' && target.same ? 'Already in this clip' : s === 'scene' && !shown && laneFit(at.scene, lane).short <= 1e-6 ? 'This panel has no clip here and no black end to fill' : null
      return {
        label: `${s === 'clip' && !shown ? 'Fill this panel’s black end' : SCOPE_LABEL[s]}${i === 0 ? ' (default)' : ''}`,
        disabled: !!why,
        title: why ?? SCOPE_TIP[s],
        onSelect: () => {
          rememberDropScope(s)
          if (!applyDropScope(s, target, use, lengths)) return
          if (use.assets.length) {
            void window.api.library.op({ op: 'touch', ids: use.assets.map((x) => x.id) })
            void window.api.library.prioritize(use.assets.flatMap((x) => (x.prep === 'queued' ? [x.id] : [])))
          }
        }
      }
    })
    setMenu({ x: e.clientX, y: e.clientY, items })
  }

  const onContextMenu = (e: React.MouseEvent<HTMLDivElement>): void => {
    e.preventDefault()
    const el = scroller.current!
    const rect = el.getBoundingClientRect()
    const x = e.clientX - rect.left
    const y = e.clientY - rect.top
    const at = { x: e.clientX, y: e.clientY }
    const ask = (heading: string, value: string, placeholder: string, hint: string, onApply: (text: string) => void): void =>
      setPrompt({ ...at, heading, value, placeholder, hint, onApply })
    if (y < rulerH && x > LABEL_W) return markerMenu(markerAt(x), timeAt(x), at, ask)
    if (inTexts(y)) return textMenu(x, y, at, ask)
    if (inMusic(y) && x > LABEL_W) {
      const hit = musicAt(x)
      const track = hit && project.audio.find((t) => t.id === hit.m.clip.sourceId)
      if (!hit || !track) return
      const piece = hit.m.clip
      if (editable) {
        selectMusic(piece.id)
        clearSelection()
      }
      setMenu({ ...at, items: buildTimelineMusicContextMenuItems(piece, track, editable, ask, setPanelNote, project) })
      return
    }
    if (inPanelsHdr(y) || (x < LABEL_W && rowAt(y) >= 0)) {
      // Panel structure: add from the header, rename / remove from a row label.
      const row = inPanelsHdr(y) ? -1 : rowAt(y)
      const items: MenuItem[] = []
      const add = addPanelState
      if (row >= 0) {
        // The panel's own menu (the same as in the Preview) for the scene at the playhead; the montage-wide moves and removal go in its Arrange group.
        const here = sceneAt(a, playhead.current)?.scene
        const cell = here?.panels.find((q) => q.index === row)
        if (here && cell) {
          const up = moveButtonState(project, row, -1)
          const down = moveButtonState(project, row, 1)
          const rem = removeButtonState(project, row)
          const clip = cell.clips.find((c) => playhead.current - here.start >= c.start && playhead.current - here.start < c.start + c.duration)
          if (editable && clip) setSelection([refKey({ scene: here.id, panel: cell.id, clip: clip.id })], refKey({ scene: here.id, panel: cell.id, clip: clip.id }))
          if (
            panelMenu.open(at, {
              sceneId: here.id,
              panelId: cell.id,
              clipKey: clip ? refKey({ scene: here.id, panel: cell.id, clip: clip.id }) : null,
              arrange: [
                sepItem,
                { label: 'Move panel up (whole montage)', disabled: !editable || !up.enabled, title: up.title, onSelect: () => setPanelNote(movePanelNow(row, -1).message) },
                { label: 'Move panel down (whole montage)', disabled: !editable || !down.enabled, title: down.title, onSelect: () => setPanelNote(movePanelNow(row, 1).message) },
                { label: `Remove panel ${row + 1} from the montage…`, disabled: !editable || !rem.enabled, title: rem.title, onSelect: () => setRemoveAsk(row) }
              ]
            })
          )
            return
        }
      }
      items.push({ label: 'Add panel', disabled: !editable || !add.enabled, title: editable ? add.title : 'Editing is done in the main window', onSelect: addPanelFromTimeline })
      if (row >= 0) {
        const rem = removeButtonState(project, row)
        const up = moveButtonState(project, row, -1)
        const down = moveButtonState(project, row, 1)
        items.push(
          { label: 'Move panel up', disabled: !editable || !up.enabled, title: up.title, onSelect: () => setPanelNote(movePanelNow(row, -1).message) },
          { label: 'Move panel down', disabled: !editable || !down.enabled, title: down.title, onSelect: () => setPanelNote(movePanelNow(row, 1).message) },
          { label: 'Duplicate panel', disabled: !editable || !!duplicateWhy(row), title: duplicateWhy(row) ?? undefined, onSelect: () => setPanelNote(duplicatePanelNow(row).message) },
          { label: 'Rename panel…', disabled: !editable, onSelect: () => ask(`Name for panel ${row + 1}`, project.panels[row]?.name ?? '', '', `Up to ${PANEL_NAME_MAX} characters`, (text) => renamePanel(row, text)) },
          { label: `Remove panel ${row + 1}…`, disabled: !editable || !rem.enabled, title: rem.title, onSelect: () => setRemoveAsk(row) }
        )
      }
      setMenu({ ...at, items })
      return
    }
    if (inBgHdr(y)) return bgGroupMenu(at)
    if (inBg(y) && x < LABEL_W) {
      const k = bgLayerAt(y)
      return k >= 0 && bgList[k] ? bgLayerMenu(k, 'project', at) : bgGroupMenu(at)
    }
    if (x < LABEL_W) return
    if (inBg(y)) return bgMenu(x, y, at)
    // The scene strip (Advanced): add a scene next to the one under the pointer, or remove an inserted one.
    if (showScenes && y >= rulerH && y < bgHdrY) {
      const t = timeAt(x)
      const found = a.scenes.findIndex((s) => t >= s.start && t < s.start + s.duration)
      const idx = found >= 0 ? found : a.scenes.length - 1
      const s = a.scenes[idx]
      if (!s) return
      const isCollapsed = collapsedIds.has(s.id)
      const items = buildTimelineSceneStripContextMenuItems(
        s,
        a,
        idx,
        editable,
        isCollapsed,
        roll,
        stretchFillOf(a),
        () => setSceneCollapsed([s.id], !isCollapsed),
        () => setRoll((v) => !v)
      )
      setMenu({ ...at, items })
      return
    }
    const r = rowAt(y)
    const hidSpan = r >= 0 && x > LABEL_W ? spanAt(spansRef.current, timeAt(x)) : null
    if (hidSpan) {
      setMenu({ ...at, items: [{ label: 'Expand this scene', onSelect: () => setSceneCollapsed([hidSpan.id], false) }] })
      return
    }
    const b = r >= 0 ? blockAt(model.rows[r], timeAt(x)) : null
    const item = b?.item
    if (!b || !item) return
    let refs: ClipRef[] = []
    if (b.ref && editable) {
      const keys = getSelection().keys
      if (keys.has(b.key)) refs = allRefs(a).filter((ref) => keys.has(refKey(ref)))
      else {
        setSelection([b.key], b.key)
        refs = [b.ref]
      }
    }
    const raw = store.getState().project.arrangement
    const own = refs.map((ref) => locate(raw, ref)?.clip.title ?? '')
    const same = own.every((t) => t === own[0])
    const clipRef = b.ref
    const cellNo = clipRef ? locate(raw, clipRef)?.panel.index : undefined
    const items = buildTimelineClipContextMenuItems(refs, item, b, editable, fps, same, own, ask, cellNo === undefined ? 'Panel menu…' : `Panel ${cellNo + 1} menu…`, () => {
      if (!clipRef) return
      panelMenu.open(at, { sceneId: clipRef.scene, panelId: clipRef.panel, clipKey: b.key })
    }, {
      setPanelNote,
      selectMatching,
      copyAttrs,
      pasteAttrs,
      hasCopied: !!getCopied(),
      setSelectedLength,
      removeSelected,
      rippleDeleteSelected,
      toggleDisable: () => void runCommand('timeline.disableClip')
    })
    setMenu({ ...at, items })
  }

  // ---- Keys (while the timeline has focus) ----
  /** The editing keys (split, remove, duplicate, select all), shared by the keyboard and the Edit/Trim/Clip menus. False = nothing done. */
  const editKey = (k: string, ctrl: boolean, shift = false): boolean => {
    const textId = textSel
    const f = textId ? getTextItem() : null
    const texts = store.getState().project.arrangement.texts ?? []
    const textRow = textId ? texts.find((x) => x.id === textId) : undefined
    const decision = editKeyDecision({
      editable,
      k,
      ctrl,
      shift,
      textFocused: !!textFocus.current,
      hasTextSel: !!textId,
      hasClipKeys: getSelection().keys.size > 0,
      clipKeyCount: getSelection().keys.size,
      hasMusicSelection: !!getMusicSelection(),
      textExists: !!textRow,
      textLocked: !!textRow?.locked,
      focusMatchesTextOcc: !!(f && textId && f.text === textId && f.occ !== undefined)
    })
    switch (decision.type) {
      case 'none':
      case 'textMissing':
      case 'textLocked':
        return false
      case 'textSplit':
        splitTextAt(textId!, playhead.current)
        break
      case 'textSkip': {
        if (!textRow || f?.occ === undefined) return false
        setText(textRow.id, { schedule: overrideOccurrence(textRow, f.occ, { skip: true }).schedule }, 'Skip appearance')
        break
      }
      case 'textRemove':
        removeText(textId!)
        break
      case 'bladeAll':
        splitAt(playhead.current, 'all')
        break
      case 'bladeMusic':
        splitMusicAt(playhead.current)
        break
      case 'bladeSelected':
        splitAt(playhead.current)
        break
      case 'toggleBlade':
        setBlade((v) => !v)
        break
      case 'addMarker': {
        const bad = addMarkerAt(playhead.current)
        if (bad) setPanelNote(bad)
        break
      }
      case 'addKey': {
        const bad = addKeyForLastEdited(playhead.current)
        if (bad) setPanelNote(bad)
        break
      }
      case 'removeMusic':
        removeSelectedMusic()
        break
      case 'split':
        if (!trySplitSelectedMusicAt(playhead.current, getSelection().keys.size > 0)) splitAt(playhead.current)
        break
      case 'removeSelected':
        removeSelected()
        break
      case 'duplicate':
        duplicateSelected()
        break
      case 'selectAll':
        setSelection(allRefs(a).map(refKey), getSelection().anchor)
        break
      default:
        return false
    }
    return true
  }
  /** Paste Attributes (ED-PA): copy the selected clip's settings / open the paste dialog for the selected clips. */
  const copyAttrs = (): void => {
    if (!editable) return
    const bad = copyAttributes()
    setPanelNote(bad ?? 'Attributes copied. Select other clips and choose Edit > Paste Attributes.')
  }
  const pasteAttrs = (): void => {
    if (!editable) return
    const bad = openPasteDialog()
    if (bad) setPanelNote(bad)
  }
  // Menu bindings (H6): registered while the timeline is on screen, delegating to the latest closures; the menu row is left out otherwise.
  const menuActs = useRef<Record<string, () => void>>({})
  menuActs.current = {
    'timeline.split': () => void editKey('s', false),
    'timeline.bladeSelected': () => void editKey('b', true),
    'timeline.bladeAll': () => void editKey('k', true, true),
    // Alt+] / Alt+[ act on the selected music piece when no clip is selected (same rule as S / split)
    'timeline.altNext': () => { if (editable && !(getSelection().keys.size === 0 && cycleSelectedMusicAlternate(1))) cycleSelectedAlternates(1) },
    'timeline.altPrev': () => { if (editable && !(getSelection().keys.size === 0 && cycleSelectedMusicAlternate(-1))) cycleSelectedAlternates(-1) },
    'timeline.musicAltNext': () => { if (editable) cycleSelectedMusicAlternate(1) },
    'timeline.musicAltPrev': () => { if (editable) cycleSelectedMusicAlternate(-1) },
    'timeline.altPickFinal': () => { if (editable) pickFinalSelected() },
    'timeline.bladeTool': () => void editKey('c', false),
    'timeline.selectRight': () => void selectFromPlayhead(playhead.current, 1, false),
    'timeline.selectLeft': () => void selectFromPlayhead(playhead.current, -1, false),
    'timeline.selectRightRow': () => void selectFromPlayhead(playhead.current, 1, true),
    'timeline.selectLeftRow': () => void selectFromPlayhead(playhead.current, -1, true),
    'timeline.delete': () => {
      if (!editable) return
      const refs = selectedRefs()
      if (refs.length) {
        const why = laneLockRefusalNote(a, refs, project.panels)
        if (why) {
          setPanelNote(why)
          return
        }
      }
      void editKey('delete', false)
    },
    'timeline.rippleDelete': () => {
      if (!editable || !getSelection().keys.size) return
      const why = laneLockRefusalNote(a, selectedRefs(), project.panels)
      if (why) {
        setPanelNote(why)
        return
      }
      rippleDeleteSelected()
    },
    'timeline.duplicate': () => void editKey('d', true),
    'timeline.disableClip': () => {
      if (!editable) return
      const refs = selectedRefs()
      if (!refs.length) {
        setPanelNote('Select a clip to disable or re-enable.')
        return
      }
      const raw = store.getState().project.arrangement
      const enable = refs.every((r) => locate(raw, r)?.clip.disabled === true)
      const r = applyProjectOps(
        {
          v: OPS_VERSION,
          label: enable ? `Enable ${refs.length === 1 ? 'clip' : `${refs.length} clips`}` : `Disable ${refs.length === 1 ? 'clip' : `${refs.length} clips`}`,
          ops: [{ id: 'o1', op: 'clip.disable', args: { refs, disabled: !enable } }]
        },
        'user'
      )
      if (!r.ok) setPanelNote(r.error || 'Could not change disable.')
    },
    'timeline.selectAll': () => void editKey('a', true),
    'timeline.copyAttributes': () => copyAttrs(),
    'timeline.pasteAttributes': () => pasteAttrs(),
    'timeline.addKeyframe': () => void editKey('k', false),
    'timeline.addMarker': () => void editKey('m', false),
    'timeline.nextMarker': () => void gotoMarker(1, playhead.current),
    'timeline.prevMarker': () => void gotoMarker(-1, playhead.current),
    'timeline.markers': () => setMarkersOpen(true),
    // NOTES-timeline: a note over the selected clip(s) = one range marker named "Note" (existing marker model); the inline
    // clip-note editor opens on it so typing fills the tag (FIX-NOTES-timeline-review).
    'notes.clipNote': () => {
      if (!editable) return
      const keys = selection.keys
      let x0 = Infinity, x1 = -Infinity
      for (const row of model.rows) for (const b of row) if (b.ref !== null && keys.has(b.key)) { x0 = Math.min(x0, b.x0); x1 = Math.max(x1, b.x1) }
      if (!(x1 > x0)) {
        setPanelNote('Select a clip to add a note to it.')
        return
      }
      const r = addClipNoteMarker(x0, x1)
      if ('error' in r) {
        setPanelNote(r.error)
        setMarkersOpen(true)
      } else setClipNoteEdit(r.id)
    },
    'timeline.zoomIn': () => zoomTo(pps * 1.5, view.w / 2),
    'timeline.zoomOut': () => zoomTo(pps / 1.5, view.w / 2),
    'timeline.zoomFit': () => setZoom(null),
    'timeline.waveformZoomIn': () => {
      patchTimelineView({ waveformZoom: stepWaveformZoom(getTimelineView().waveformZoom, 1) })
      drawRef.current()
    },
    'timeline.waveformZoomOut': () => {
      patchTimelineView({ waveformZoom: stepWaveformZoom(getTimelineView().waveformZoom, -1) })
      drawRef.current()
    },
    'timeline.waveformZoomReset': () => {
      patchTimelineView({ waveformZoom: WAVEFORM_ZOOM_DEFAULT })
      drawRef.current()
    },
    'timeline.toggleGroups': () => toggleAllVideoGroups(),
    'timeline.laneLock': () => {
      if (!editable) return
      const refs = selectedRefs()
      if (refs.length) {
        const at = locate(a, refs[0])
        if (!at) return
        editLaneLock(at.panel.index, 'lock', at.panel.locked !== true, at.panel.locked ? `Unlock ${timelinePanelLabel(at.panel.index, project.panels[at.panel.index])}` : `Lock ${timelinePanelLabel(at.panel.index, project.panels[at.panel.index])}`)
        return
      }
      if (musicSel) {
        editLaneLock('music', 'lock', a.musicLocked !== true, a.musicLocked ? 'Unlock Music' : 'Lock Music')
        return
      }
      setPanelNote('Select a clip (or the music row) to lock or unlock its lane.')
    },
    'timeline.laneSyncLock': () => {
      if (!editable) return
      const refs = selectedRefs()
      if (refs.length) {
        const at = locate(a, refs[0])
        if (!at) return
        editLaneLock(at.panel.index, 'sync', at.panel.syncLock !== true, at.panel.syncLock ? `Clear sync lock on ${timelinePanelLabel(at.panel.index, project.panels[at.panel.index])}` : `Sync lock ${timelinePanelLabel(at.panel.index, project.panels[at.panel.index])}`)
        return
      }
      if (musicSel) {
        editLaneLock('music', 'sync', a.musicSyncLock !== true, a.musicSyncLock ? 'Clear sync lock on Music' : 'Sync lock Music')
        return
      }
      setPanelNote('Select a clip (or the music row) to turn sync lock on or off.')
    },
    'timeline.insert': () => {
      if (!editable) return
      const err = commitPointEdit('insert')
      if (err) setPanelNote(err)
    },
    'timeline.overwrite': () => {
      if (!editable) return
      const err = commitPointEdit('overwrite')
      if (err) setPanelNote(err)
    },
    'timeline.replace': () => {
      if (!editable) return
      const err = commitPointEdit('replace')
      if (err) setPanelNote(err)
    },
    'timeline.fitToFill': () => {
      if (!editable) return
      const err = commitPointEdit('fitToFill')
      if (err) setPanelNote(err)
    },
    'timeline.markProgramIn': () => {
      setProgramIn(playhead.current, project.render.fps)
      setPanelNote('Program In set')
      requestDraw()
    },
    'timeline.markProgramOut': () => {
      setProgramOut(playhead.current, project.render.fps)
      setPanelNote('Program Out set')
      requestDraw()
    },
    'timeline.clearProgramMarks': () => {
      clearProgramMarks()
      setPanelNote('Program marks cleared')
      requestDraw()
    },
    // Registered by every timeline (the last one wins); the apply goes through the store (musicEditRefusal), so a
    // read-only timeline view opens it too.
    'timeline.fitMusicToVideo': () => {
      const t = fitSoundtrackTarget(project)
      if ('reason' in t) setPanelNote(t.reason)
      else setFitOpen(true)
    }
  }
  useEffect(
    () => registerCommands(Object.fromEntries(Object.keys(menuActs.current).map((id) => [id, { run: () => menuActs.current[id]?.() }]))),
    []
  )
  useEffect(() => onPointEditUi(() => requestDraw()), [])
  /** Tab focuses the Main lock chip (canvas) so keyboard users see a focus ring; a second Tab clears it and leaves. True when the key is used up. */
  const tabToLaneChip = (e: React.KeyboardEvent, ctrl: boolean): boolean => {
    if (e.key !== 'Tab' || ctrl || e.altKey || !editable || !headerCtl(0).lockBtns) return false
    if (!laneChipFocusRef.current) {
      e.preventDefault()
      e.stopPropagation()
      setLaneChipFocusNowRef.current({ row: 0, kind: 'lock' })
      return true
    }
    setLaneChipFocusNowRef.current(null)
    return false // default Tab moves focus out of the timeline
  }
  /** Edit keys (only when the timeline is editable). True when the key was handled (the caller then swallows it). */
  const editableKeyDown = (e: React.KeyboardEvent, k: string, ctrl: boolean): boolean => {
    // UQ-3: resolve timeline commands through the effective keymap (presets / custom) before legacy letter matching.
    const mapped = localCommandForKey(
      e.nativeEvent,
      platformOf(),
      { typing: false, unlocked: true, studio: 'video' },
      Object.keys(menuActs.current),
      effectiveCommands()
    )
    if (mapped && menuActs.current[mapped]) {
      void runCommand(mapped)
      return true
    }
    const arrow = k === 'arrowleft' || k === 'arrowright'
    if (!e.altKey && arrow && getSelection().keys.size) {
      // Frame trim: Left/Right move the end of the selected clips by a frame (Shift: ten); Ctrl moves the start instead.
      nudgeSelectedEdge(ctrl ? 'start' : 'end', (k === 'arrowright' ? 1 : -1) * (e.shiftKey ? 10 : 1))
      return true
    }
    if (editKey(k, ctrl, e.shiftKey)) return true // Backspace alias and any legacy keys not in the overlay
    if (k === 'escape') {
      if (getPointEditGhost() || blade) {
        if (getPointEditGhost()) cancelPointEditPreview()
        if (blade) setBlade(false)
        requestDraw()
      } else clearSelection()
      return true
    }
    if (e.altKey && arrow && selectedScenes.length === 1) {
      // Keyboard reorder: Alt+Left / Alt+Right moves the selected scene earlier / later (one undo step).
      const i = a.scenes.findIndex((x) => x.id === selectedScenes[0])
      if (i < 0) return false
      moveScene(selectedScenes[0], i + (k === 'arrowleft' ? -1 : 1))
      return true
    }
    return false
  }
  const onKeyDown = (e: React.KeyboardEvent): void => {
    const k = e.key.toLowerCase()
    const ctrl = e.ctrlKey || e.metaKey
    if (tabToLaneChip(e, ctrl)) return
    if (k === '=' || k === '+') zoomTo(pps * 1.5, view.w / 2)
    else if (k === '-') zoomTo(pps / 1.5, view.w / 2)
    else if (k === '0' && !ctrl) setZoom(null)
    else if (e.altKey && e.shiftKey && (k === 'arrowright' || k === 'arrowleft')) {
      gotoMarker(k === 'arrowright' ? 1 : -1, playhead.current)
      e.preventDefault()
    } else if (!editable || !editableKeyDown(e, k, ctrl)) return
    e.preventDefault()
    e.stopPropagation()
  }

  const count = selection.keys.size
  const sceneLabels = a.scenes.map((s, i) => scenes?.find((x) => x.id === s.id)?.label ?? `Scene ${i + 1}`)
  const mediaPaths = useMemo(() => new Map(project.media.map((m) => [m.id, m.path])), [project.media])
  const mediaKinds = useMemo(() => new Map(project.media.map((m) => [m.id, m.kind])), [project.media])
  const outline = useMemo(() => (storyboard ? buildOutline({ arrangement: a, panels: project.panels, media: project.media }) : undefined), [storyboard, a, project.panels, project.media])
  const mediaNames = useMemo(() => new Map(project.media.map((m) => [m.id, displayTitle(m)])), [project.media])
  /** Jump box (spec 30): a scene number, a time, or text matched against scene and file names. Selects and moves the playhead; nothing is hidden or changed. */
  const goToScene = (i: number): void => {
    const n = Math.max(0, Math.min(a.scenes.length - 1, i))
    const sc = a.scenes[n]
    if (!sc) return
    onSelectScenes?.([sc.id])
    seek(sc.start)
    revealTime(sc.start)
  }
  const sceneText = (i: number): string => {
    const parts = [sceneLabels[i] ?? '', `scene ${i + 1}`]
    for (const p of a.scenes[i].panels) for (const c of p.clips) if (c.sourceId) parts.push(mediaNames.get(c.sourceId) ?? '')
    return parts.join(' ')
  }
  const runJump = (dir: 1 | -1): void => {
    const j = parseJump(jumpQ)
    if (!j) return
    if (j.kind === 'scene') return goToScene(j.index)
    if (j.kind === 'time') {
      const i = sceneIndexAt(a.scenes, j.t)
      if (i >= 0) onSelectScenes?.([a.scenes[i].id])
      seek(j.t)
      return revealTime(j.t)
    }
    const matches = jumpFound?.q === j.q ? jumpFound.matches : searchScenes(a.scenes.length, sceneText, j.q)
    const at = jumpFound?.q === j.q ? jumpFound.at : sceneIndexAt(a.scenes, playhead.current)
    const n = nextMatch(matches, at, dir)
    setJumpFound({ q: j.q, matches, at: n })
    if (n >= 0) goToScene(n)
  }
  /** Scrolls the timeline so montage time `t` is in view. */
  const revealTime = (t: number): void => {
    const el = scroller.current
    if (!el) return
    const x0 = t * pps
    if (x0 < el.scrollLeft || x0 > el.scrollLeft + el.clientWidth - LABEL_W - 24) el.scrollLeft = Math.max(0, x0 - 12)
  }
  // One edit group on the timeline, all through the registry (audit F5). Labels/keys from the registry; run via commandId → runCommand.
  function timelineShellToolbar(): React.JSX.Element {
    const editItems: ToolbarItem[] = [
      {
        id: 'split',
        commandId: 'timeline.split',
        label: commandCompactLabel('timeline.split') ?? 'Split',
        shortcut: 'S',
        group: 'cut',
        hint: timelineMusicOnlyHint('split', !!musicSel, count) ?? 'split the selected clips (or every clip) at the playhead'
      },
      {
        id: 'blade-all',
        commandId: 'timeline.bladeAll',
        label: commandCompactLabel('timeline.bladeAll') ?? 'Blade all',
        shortcut: 'Ctrl+Shift+K',
        group: 'cut',
        hint: 'split every clip under the playhead, in all panels'
      },
      {
        id: 'blade',
        commandId: 'timeline.bladeTool',
        label: commandCompactLabel('timeline.bladeTool') ?? 'Blade',
        shortcut: 'C',
        group: 'cut',
        pressed: blade,
        hint: 'click a clip to split it there (Esc leaves)'
      },
      {
        id: 'duplicate',
        commandId: 'timeline.duplicate',
        label: commandCompactLabel('timeline.duplicate') ?? 'Duplicate',
        shortcut: 'Ctrl+D',
        group: 'clip',
        hint: 'duplicate the selected clips',
        disabled: !count
      },
      {
        id: 'remove',
        commandId: 'timeline.delete',
        label: commandCompactLabel('timeline.delete') ?? 'Lift',
        shortcut: 'Delete',
        group: 'clip',
        hint: timelineMusicOnlyHint('remove', !!musicSel, count) ?? 'lift the selected clips and leave a gap; the library keeps them',
        disabled: !count && !musicSel
      },
      {
        id: 'ripple',
        commandId: 'timeline.rippleDelete',
        label: commandCompactLabel('timeline.rippleDelete') ?? 'Extract',
        shortcut: 'Shift+Delete',
        group: 'clip',
        hint: 'extract the selected clips and close the gap; the library keeps them',
        disabled: !count
      },
      {
        id: 'select-matching',
        label: 'Select matching',
        group: 'select',
        disabled: !count,
        hint: 'select every clip like the selected one, anywhere in the montage',
        menu: [
          { id: 'source', label: 'Same file', run: () => selectMatching('source') },
          { id: 'kind', label: 'Same type (photo, GIF, video)', run: () => selectMatching('kind') },
          { id: 'filter', label: 'Same filter', run: () => selectMatching('filter') }
        ]
      }
    ]
    const editShown = applyToolbarPrefs(editItems, toolPrefs)
    const hasSelection = timelineHasSelection(count, !!musicSel)
    return (
      <div className="tl-toolbar" role="toolbar" aria-label="Timeline">
        {!hideTransport && <TransportBar engine={engine} playing={!!preview?.playing} rate={preview?.rate ?? 1} dir={preview?.dir} skipped={preview?.skipped} disabled={!engine || (preview?.duration ?? 0) <= 0} />}
        {editable && (
          <>
            <Toolbar label="Edit tools" items={editShown.filter((it) => !SELECTION_TOOLS.has(it.id))} />
            {hasSelection && <Toolbar label="Selection tools" items={editShown.filter((it) => SELECTION_TOOLS.has(it.id))} />}
            {count > 0 ? (
              <span className="muted small tl-hint" aria-live="polite" data-testid="tl-selection-count">
                {`${count.toLocaleString()} selected`}
              </span>
            ) : (
              <Popover label="Timeline selection help" trigger="?">
                <p className="muted small" data-testid="tl-selection-help">
                  Click, Ctrl+click, Shift+click or drag to select clips on the timeline.
                </p>
              </Popover>
            )}
          </>
        )}
        {onRegenerateScenes && selectedScenes.length > 0 && (
          <button
            title={`Pick a new layout for the ${selectedScenes.length === 1 ? 'selected scene' : `${selectedScenes.length} selected scenes`}, keeping their media and timing`}
            onClick={() => onRegenerateScenes(selectedScenes)}
          >
            New layout
          </button>
        )}
        <span className="spacer" />
        {panelNote && <span className="pill" role="status">{panelNote}</span>}
        {a.edited && !stale && <span className="pill">Edited by hand</span>}
        {stale &&
          (confirmRebuild ? (
            <span className="tl-confirm">
              Discard hand edits and rebuild from the library and settings?
              <button
                className="danger"
                title="Rebuild the timeline from the library and settings; hand edits are discarded (Undo brings them back)"
                onClick={() => {
                  setConfirmRebuild(false)
                  store.regenerate('Rebuild timeline')
                }}
              >
                Rebuild
              </button>
              <button title="Keep the hand-edited timeline as it is" onClick={() => setConfirmRebuild(false)}>
                Cancel
              </button>
            </span>
          ) : (
            <button
              className="warn-text"
              title="The timeline was edited by hand, so library and settings changes since then aren't in it. Rebuilding discards the hand edits (Undo brings them back)."
              onClick={() => setConfirmRebuild(true)}
            >
              ⚠ Library or settings changed · Rebuild…
            </button>
          ))}
        <Toolbar
          label="Timeline view"
          items={
            [
              ...(['compact', 'normal', 'large'] as const).map((d, i) => ({
                id: `height-${d}`,
                label: ['S', 'M', 'L'][i],
                group: 'height',
                pressed: density === d && rowStep === 0,
                hint: `${['Small', 'Medium', 'Large'][i]} track height (same as Rows → Density ${d})`,
                run: () => (setDensity(d), setRowStep(0))
              })),
              ...(editable
                ? [{ id: 'snap', label: 'Snap', group: 'snapping', pressed: snap, hint: 'snap trims to the playhead, clip edges and scene edges (hold Alt to bypass)', run: () => setSnap((v) => !v) }]
                : []),
              ...(editable
                ? [
                    {
                      id: 'customize-tools',
                      label: 'Tools',
                      group: 'snapping',
                      hint: 'choose which edit tools show and their order; hidden tools stay in Ctrl K and keep their shortcuts',
                      popover: () => {
                        const ordered = applyToolbarPrefs(editItems, { hidden: [], order: toolPrefs.order }).map((it) => it.id)
                        return (
                          <div className="tl-rows-body" role="group" aria-label="Edit tools">
                            {ordered.map((id, i) => {
                              const it = editItems.find((e) => e.id === id)!
                              return (
                                <div key={id} className="tl-rows-head">
                                  <label>
                                    <input
                                      type="checkbox"
                                      checked={!toolPrefs.hidden.includes(id)}
                                      onChange={(e) => setToolPrefs({ order: ordered, hidden: e.target.checked ? toolPrefs.hidden.filter((h) => h !== id) : [...toolPrefs.hidden, id] })}
                                    />{' '}
                                    {it.label}
                                  </label>
                                  <button aria-label={`Move ${it.label} earlier`} title="Move earlier" disabled={i === 0} onClick={() => setToolPrefs({ hidden: toolPrefs.hidden, order: moveToolbarItem(ordered, id, -1) })}>
                                    ↑
                                  </button>
                                  <button aria-label={`Move ${it.label} later`} title="Move later" disabled={i === ordered.length - 1} onClick={() => setToolPrefs({ hidden: toolPrefs.hidden, order: moveToolbarItem(ordered, id, 1) })}>
                                    ↓
                                  </button>
                                </div>
                              )
                            })}
                            <div className="tl-rows-head">
                              <button title="Show every tool in the default order" onClick={() => setToolPrefs({ hidden: [], order: [] })}>
                                Reset
                              </button>
                            </div>
                          </div>
                        )
                      }
                    }
                  ]
                : []),
              {
                id: 'rows',
                label: `More${hiddenRows.size ? ` (${model.rowCount - hiddenRows.size}/${model.rowCount} rows)` : ''}${spans.length ? ` · ${spans.length} collapsed` : ''}`,
                group: 'view',
                hint: 'Storyboard, Jump, Thumbnails and the panel rows (show or collapse each row, row height); only changes this view',
                popover: () => (
                  <div className="tl-rows-body" role="group" aria-label="More timeline options">
                    <div className="tl-rows-head" role="group" aria-label="Storyboard">
                      <Button
                        kind="ghost"
                        selected={storyboard}
                        title="Scene tiles to jump around and reorder"
                        onClick={() => {
                          if (!storyboard) onWantHeight?.(440)
                          setStoryboard((v) => !v)
                        }}
                      >
                        Storyboard
                      </Button>
                      <select
                        className="tl-visual"
                        aria-label="Timeline thumbnails"
                        title="Thumbnails on the timeline clips (only the clips in view are drawn)"
                        value={visual ?? 'off'}
                        onChange={(e) => setVisual(e.target.value === 'off' ? null : (e.target.value as VisualSize))}
                      >
                        <option value="off">Compact</option>
                        <option value="small">Thumbnails S</option>
                        <option value="medium">Thumbnails M</option>
                        <option value="large">Thumbnails L</option>
                      </select>
                    </div>
                    <div className="tl-rows-head" role="group" aria-label="Jump">
                      <input
                        type="search"
                        className="tl-jump"
                        value={jumpQ}
                        placeholder="Jump: scene 12, 1:23, name"
                        aria-label="Jump to a scene, a time, or search scene and file names"
                        title="Type a scene number (12 or scene 12), a time (1:23, 90s, 2m) or part of a scene or file name, then Enter. Enter again goes to the next match; Shift+Enter to the previous. Nothing is hidden or changed."
                        onChange={(e) => {
                          setJumpQ(e.target.value)
                          setJumpFound(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') runJump(e.shiftKey ? -1 : 1)
                          e.stopPropagation()
                        }}
                      />
                      {jumpFound && (
                        <span className="muted small" role="status">
                          {jumpMatchStatus(jumpFound.matches.length)}
                        </span>
                      )}
                    </div>
                    <div className="tl-rows-head">
                      <button aria-label="Shorter rows" title="Shorter rows" disabled={rowH <= ROW_H_MIN} onClick={() => setRowStep((n) => n - 1)}>
                        −
                      </button>
                      <span className="muted small">Row height {rowH}px</span>
                      <button aria-label="Taller rows" title="Taller rows" disabled={rowH >= ROW_H_MAX} onClick={() => setRowStep((n) => n + 1)}>
                        +
                      </button>
                      <button title="Show every panel row and the default height" onClick={() => (setHiddenRows(new Set()), setRowStep(0), setDensity('normal'))}>
                        Reset
                      </button>
                    </div>
                    <div className="tl-rows-head" role="group" aria-label="Row density">
                      <span className="muted small">Density</span>
                      {ROW_DENSITIES.map((d) => (
                        <button
                          key={d}
                          aria-pressed={density === d}
                          title={`${d[0].toUpperCase()}${d.slice(1)} rows. Rows share the free height; with many panels the list scrolls.`}
                          onClick={() => (setDensity(d), setRowStep(0))}
                        >
                          {d[0].toUpperCase()}{d.slice(1)}
                        </button>
                      ))}
                    </div>
                    <div className="tl-rows-head" role="group" aria-label="Scenes">
                      <span className="muted small">Scenes{spans.length ? ` (${spans.length} collapsed)` : ''}</span>
                      <button
                        title="Collapse the selected scenes (or all, with none selected) to one header each. Only changes this view."
                        disabled={a.scenes.length < 2}
                        onClick={() => setSceneCollapsed(selectedScenes.length ? selectedScenes : a.scenes.map((sc) => sc.id), true)}
                      >
                        Collapse
                      </button>
                      <button title="Expand every collapsed scene" disabled={!spans.length} onClick={() => setSceneCollapsed(spans.map((sp) => sp.id), false)}>
                        Expand all
                      </button>
                    </div>
                    <div className="tl-rows-list">
                      {Array.from({ length: model.rowCount }, (_, r) => (
                        <label key={r}>
                          <input
                            type="checkbox"
                            checked={!hiddenRows.has(r)}
                            disabled={!hiddenRows.has(r) && hiddenRows.size >= model.rowCount - 1}
                            onChange={(e) =>
                              setHiddenRows((h) => {
                                const n = new Set(h)
                                if (e.target.checked) n.delete(r)
                                else n.add(r)
                                return n
                              })
                            }
                          />{' '}
                          P{r + 1}
                        </label>
                      ))}
                    </div>
                  </div>
                )
              }
            ] as ToolbarItem[]
          }
        />
        <span
          className="tl-zoom"
          data-testid="tl-waveform-zoom"
          role="group"
          aria-label="Waveform height"
          title="Waveform height (display only; never changes gain). Alt+scroll zooms waveforms."
        >
          <button
            className="icon-btn"
            type="button"
            aria-label="W− Waveform zoom out"
            title="Waveform height − (display only; never changes gain)"
            onClick={() => {
              patchTimelineView({ waveformZoom: stepWaveformZoom(getTimelineView().waveformZoom, -1) })
              drawRef.current()
            }}
          >
            W−
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label="W1 Waveform zoom reset"
            title={`Waveform height reset to 1× (now ${tv.waveformZoom}×; display only)`}
            onClick={() => {
              patchTimelineView({ waveformZoom: WAVEFORM_ZOOM_DEFAULT })
              drawRef.current()
            }}
          >
            W1
          </button>
          <button
            className="icon-btn"
            type="button"
            aria-label="W+ Waveform zoom in"
            title="Waveform height + (display only; never changes gain; Alt+scroll)"
            onClick={() => {
              patchTimelineView({ waveformZoom: stepWaveformZoom(getTimelineView().waveformZoom, 1) })
              drawRef.current()
            }}
          >
            W+
          </button>
          <button className="icon-btn" aria-label="Zoom out" title="Zoom out (-)" onClick={() => zoomTo(pps / 1.5, view.w / 2)}>
            −
          </button>
          <button className="icon-btn" aria-label="Fit" title="Zoom to fit the whole montage in view (0)" onClick={() => setZoom(null)}>
            ↔
          </button>
          <button className="icon-btn" aria-label="Zoom in" title="Zoom in (+, or Ctrl+wheel)" onClick={() => zoomTo(pps * 1.5, view.w / 2)}>
            +
          </button>
        </span>
      </div>
    )
  }

  function timelineShellStoryboard(): React.JSX.Element | null {
    if (!storyboard) return null
    return (
        <Storyboard
          project={project}
          scenes={a.scenes}
          labels={sceneLabels}
          paths={mediaPaths}
          kinds={mediaKinds}
          names={mediaNames}
          outline={outline}
          selected={selectedScenes}
          time={preview?.time ?? 0}
          editable={editable}
          onPick={(ids, scene) => {
            onSelectScenes?.(ids)
            seek(scene.start)
            const el = scroller.current
            if (el) {
              const x0 = scene.start * pps
              if (x0 < el.scrollLeft || x0 > el.scrollLeft + el.clientWidth - LABEL_W - 24) el.scrollLeft = Math.max(0, x0 - 12)
            }
          }}
          onMove={moveScene}
          onSeek={(t) => {
            seek(t)
            revealTime(t)
          }}
          onShowInTimeline={(scene) => {
            seek(scene.start)
            revealTime(scene.start)
          }}
          onPreview={(scene) => {
            seek(scene.start)
            revealTime(scene.start)
            if (engine && !engine.getState().playing) engine.toggle()
          }}
          onPickClip={(scene, panel, clip, at) => {
            const key = refKey({ scene: scene.id, panel, clip })
            setSelection([key], key)
            onSelectScenes?.([scene.id])
            seek(at)
            revealTime(at)
          }}
        />
    )
  }

  function timelineShellOverview(): React.JSX.Element {
    return (
      <>
        <div className="tl-overview-row">
          <button
            type="button"
            className="tl-overview-toggle"
            aria-pressed={overviewOn}
            title={overviewOn ? 'Hide the whole-edit overview' : 'Show the whole-edit overview'}
            onClick={() => {
              const next = !overviewOn
              setOverviewOn(next)
              try {
                localStorage.setItem('mm.timelineOverview', overviewStorageFlag(next))
              } catch {
                /* memory only */
              }
            }}
          >
            Overview
          </button>
          {overviewOn && (
            <OverviewStrip
              blocks={model.rows.flatMap((r, i) => r.map((b) => ({ start: b.x0, end: b.x1, row: i })))}
              rows={model.rows.length}
              total={duration}
              scrollSec={scrollX / pps}
              viewSec={Math.max(0, view.w - LABEL_W) / pps}
              playheadSec={playhead.current}
              onZoom={(dir) => zoomTo(pps * (dir === 'in' ? 1.25 : 0.8), (view.w + LABEL_W) / 2)}
              onScrollTo={(sec) => {
                if (scroller.current) scroller.current.scrollLeft = Math.max(0, sec * pps)
              }}
            />
          )}
        </div>
        {linkAxis && <div className="combined-ruler-slot" data-testid="combined-ruler-slot" />}
      </>
    )
  }

  function timelineShellBody(): React.JSX.Element {
    return (
      <div className="tl-body">
        {editable && project.media.length === 0 && (
          <div className="tl-empty-overlay">
            <EmptyState model={TIMELINE_EMPTY} compact />
          </div>
        )}
        <canvas ref={canvas} className="tl-canvas" aria-hidden />
        <canvas
          ref={meterProbe}
          className="tl-lane-meter"
          data-testid="tl-lane-meter-music"
          aria-hidden
          title="Music lane peak/RMS (from preview waveform)"
        />
        <div ref={hoverHost} className="tl-ph-host" style={{ display: 'none' }} aria-hidden><HoverLine left={0} testId="timeline-hover" /><div ref={scrubBox} className="tl-clip-scrub" data-testid="timeline-clip-scrub" style={{ display: 'none' }} /></div>
        {(() => {
          // Shared timeline elements (board TimelineElementsV1) over the canvas: marker pins, the music loop band + In/Out flags, trim grips on the selected clip. Never intercepts the pointer.
          const px = (t: number): number => t * pps - scrollX
          const sr = (project.music as { sampleRate?: number } | undefined)?.sampleRate ?? 48000
          const loopOn = validLoop(musicLoop)
          const sel = selection.keys
          const selected: Array<{ key: string; x0: number; x1: number; y: number }> = []
          if (editable && sel.size > 0) {
            rowList.forEach((r, p) => {
              for (const b of model.rows[r]) if (b.ref !== null && sel.has(b.key)) selected.push({ key: b.key, x0: b.x0, x1: b.x1, y: headerH + p * rowH - scrollY })
            })
          }
          return (
            <div ref={mkLayer} className="tl-states-layer" style={{ left: LABEL_W, top: secH }} data-testid="timeline-states-layer" aria-hidden={false}>
              {(a.markers ?? []).map((m) => (
                <MarkerPin key={m.id} testId="timeline-marker-pin" left={px(m.t)} color={m.color} label={pps > 40 ? m.name : undefined} />
              ))}
              {(() => {
                // NOTES-timeline: clip notes (range markers with a note / over one clip) as a tag on the clip's row showing the note
                // (else the marker name). Click jumps, double-click opens the inline clip-note editor (FIX-NOTES-timeline-review).
                if (!rowList.length) return null
                const shownRows = rowList.map((r) => model.rows[r])
                const tagTop = (p: number): number => headerH + Math.max(0, p) * rowH - scrollY + 2 - secH
                const editM = clipNoteEdit ? (a.markers ?? []).find((m) => m.id === clipNoteEdit) ?? null : null
                return (
                  <>
                    {(a.markers ?? []).slice(0, 200).map((m) => {
                      const p = clipNoteRow(m, shownRows)
                      if (!isClipNoteMarker(m, p)) return null
                      return (
                        <Button
                          key={`note-${m.id}`}
                          kind="ghost"
                          className="tl-note-tag"
                          data-testid="timeline-clip-note"
                          style={{ left: Math.max(0, px(m.t)), top: tagTop(p) }}
                          aria-label={`Clip note ${m.name}. Click to jump, double-click to edit the note`}
                          title="Click to jump the playhead here. Double-click to edit the note"
                          onClick={() => void jumpToMarker(m.id)}
                          onDoubleClick={() => setClipNoteEdit(m.id)}
                        >
                          {clipNoteTagText(m)}
                        </Button>
                      )
                    })}
                    {editM ? (
                      <ClipNoteEditor
                        key={`clip-note-edit-${editM.id}`}
                        marker={editM}
                        left={Math.max(0, px(editM.t))}
                        top={tagTop(clipNoteRow(editM, shownRows))}
                        editable={editable}
                        onClose={() => setClipNoteEdit(null)}
                        onOpenMarkers={() => setMarkersOpen(true)}
                      />
                    ) : null}
                  </>
                )
              })()}
              {loopOn && (
                <>
                  <LoopRange testId="timeline-loop" enabled={musicLoop.enabled} left={px(musicLoop.start! / sr)} width={(musicLoop.end! - musicLoop.start!) / sr * pps} />
                  <InOutFlag kind="in" testId="timeline-flag-in" left={px(musicLoop.start! / sr)} />
                  <InOutFlag kind="out" testId="timeline-flag-out" left={px(musicLoop.end! / sr)} />
                </>
              )}
              {selected.slice(0, 40).map((s) => (
                <div key={s.key} className="tl-states-row" style={{ top: s.y + 2 - secH, height: rowH - 4 }}>
                  <TrimHandle testId="timeline-trim-start" side="start" left={px(s.x0)} />
                  <TrimHandle testId="timeline-trim-end" side="end" left={px(s.x1)} />
                </div>
              ))}
            </div>
          )
        })()}
        {!linkAxis && (
          <div ref={phHost} className="tl-ph-host" aria-hidden>
            <Playhead left={0} testId="timeline-playhead" dragging={scrub.dragging} bubble={scrub.bubble} snapTag={scrub.snapTag} onScrubStart={scrub.onScrubStart} />
          </div>
        )}
        <div
          ref={scroller}
          className="tl-scroll"
          style={blade && editable ? { cursor: 'crosshair' } : undefined}
          tabIndex={0}
          role="application"
          aria-label={`Timeline, ${model.rowCount} panel rows, ${formatTime(a.duration)}${editable ? '. S splits, Delete removes, Ctrl+D duplicates, Ctrl+A selects all' : ''}`}
          onScroll={onScrolled}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onDoubleClick={onDoubleClick}
          onPointerLeave={() => { placeHover(null); if (!drag.current && scroller.current) scroller.current.style.cursor = 'default' }}
          onKeyDown={onKeyDown}
          onContextMenu={onContextMenu}
          onDragOver={onDragOver}
          onDrop={onDrop}
        >
          <div style={{ width: contentW, height: contentH }} />
        </div>
        <div
          className="tl-grip tl-grip-x"
          role="separator"
          aria-orientation="vertical"
          aria-label="Label column width"
          aria-valuemin={LABEL_W_MIN}
          aria-valuemax={LABEL_W_MAX}
          aria-valuenow={LABEL_W}
          tabIndex={0}
          title="Drag to change the label column width (double-click to reset)"
          style={{ left: LABEL_W - 5 }}
          onPointerDown={(e) => startGrip(e, 'x')}
          onDoubleClick={() => patchTimelineView({ labelW: LABEL_W_MIN })}
          onKeyDown={(e) => gripKey(e, 'x')}
        />
        <div
          className="tl-grip tl-grip-y"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Row height"
          aria-valuemin={ROW_STEP_MIN}
          aria-valuemax={ROW_STEP_MAX}
          aria-valuenow={rowStep}
          tabIndex={0}
          title="Drag to change the row height (double-click to reset)"
          style={{ top: headerH - 3, width: Math.max(10, LABEL_W - 6) }}
          onPointerDown={(e) => startGrip(e, 'y')}
          onDoubleClick={() => patchTimelineView({ rowStep: 0 })}
          onKeyDown={(e) => gripKey(e, 'y')}
        />
      </div>
    )
  }

  function timelineShellDialogs(): React.JSX.Element {
    return (
      <>
        {editable && <KeyframeLane pps={pps} scrollX={scrollX} labelW={LABEL_W} />}
        {menu && <ContextMenu {...menu} onClose={() => setMenu(null)} />}
        {fitOpen ? <SoundtrackFitDialog onClose={() => setFitOpen(false)} /> : null}
        {panelMenu.view}
        {prompt && <TitlePrompt {...prompt} onClose={() => setPrompt(null)} />}
        {pasteOpen && <PasteAttributesDialog onNote={setPanelNote} />}
        {markersOpen && <MarkersPanel markers={a.markers ?? []} editable={editable} onClose={() => setMarkersOpen(false)} onNote={setPanelNote} />}
        {removeAsk !== null && (
          <ConfirmDialog
            title={`Remove panel ${removeAsk + 1}?`}
            body={describeRemove(planRemove(project, removeAsk), removeAsk).join(' ')}
            ok="Remove panel"
            danger
            onOk={() => setPanelNote(removePanelNow(removeAsk).message)}
            onClose={() => setRemoveAsk(null)}
          />
        )}
        {bgAsk?.kind === 'delete' && (
          <ConfirmDialog
            title="Delete this background layer?"
            body={`“${layerName(bgStackOf(bgAsk.scope)[bgAsk.k], bgAsk.k)}” is removed from the background. Undo brings it back.`}
            ok="Delete layer"
            danger
            onOk={() => layerCall('Delete background layer', { op: 'background.removeLayer', args: { scope: bgAsk.scope, index: bgAsk.k } })}
            onClose={() => setBgAsk(null)}
          />
        )}
        {bgAsk?.kind === 'reset' && (
          <ConfirmDialog
            title="Reset the backgrounds?"
            body={bgAsk.scope === 'project' ? 'Every background layer of the montage is removed and the base colour shows again. Undo brings them back.' : 'This scene follows the montage background again. Undo brings its own layers back.'}
            ok="Reset"
            danger
            onOk={() => bgReset(bgAsk.scope)}
            onClose={() => setBgAsk(null)}
          />
        )}
        {/* The colour picker of "Use a colour here…" in the Backgrounds band. */}
        <input
          ref={colourInput}
          type="color"
          aria-label="Background colour here"
          tabIndex={-1}
          style={{ position: 'fixed', left: 0, bottom: 0, width: 1, height: 1, opacity: 0, pointerEvents: 'none' }}
          onChange={(e) => colourApply.current?.(e.target.value)}
        />
      </>
    )
  }

  return (
    <footer className="timeline tl-editor">
      <SequenceTabs />
      <MulticamBar />
      {timelineShellToolbar()}
      {timelineShellStoryboard()}
      {timelineShellOverview()}
      {timelineShellBody()}
      {timelineShellDialogs()}
    </footer>
  )
}

type PanelRowsDrawCtx = {
  c: CanvasRenderingContext2D
  g: { w: number; h: number; sx: number; sy: number }
  col: Record<string, string>
  kinds: Record<string, string>
  LABEL_W: number
  rowH: number
  t0: number
  t1: number
  X: (t: number) => number
  pps: number
  keys: ReadonlySet<string>
}

/**
 * Status-pill refusal for a locked lane. Uses the same label as the timeline header
 * (Main / B-roll / …) so Lift refusal matches what the person sees; laneLock.ts keeps Panel N for ops.
 */
function laneLockRefusalNote(
  a: Arrangement,
  refs: ClipRef[],
  panels: { name?: string }[]
): string | null {
  for (const r of refs) {
    const at = locate(a, r)
    if (!at || at.panel.locked !== true) continue
    return `${timelinePanelLabel(at.panel.index, panels[at.panel.index] ?? null)} is locked. Unlock it first.`
  }
  return lockRefusalForRefs(a, refs, (panel) => panels[panel.index] ?? null)
}

/**
 * J/L sound extent: a thin bar along the clip's bottom edge from where the sound starts to where it ends, with a
 * grab tab at each end. Shown for selected clips and for any clip that already has a cut; the picture is unchanged.
 */
function drawJlStrip(
  c: CanvasRenderingContext2D,
  b: Model['rows'][number][number],
  y: number,
  rowH: number,
  X: (t: number) => number,
  selected: boolean,
  ink: string
): void {
  if (jlRefusal(b.clip, !!b.item && b.item.kind === 'video' && b.item.hasAudio !== false)) return
  const cut = hasJL(b.clip)
  if (!selected && !cut) return
  const o = jlOf(b.clip)
  const x0 = X(b.x0 - o.audioIn)
  const x1 = X(b.x1 + o.audioOut)
  const top = y + rowH - 2 - JL_BAND_PX
  c.fillStyle = ink
  c.globalAlpha = cut ? 0.95 : 0.6
  c.fillRect(x0, top, Math.max(1, x1 - x0), JL_BAND_PX)
  c.fillRect(x0 - 1, top - 2, 3, JL_BAND_PX + 2)
  c.fillRect(x1 - 2, top - 2, 3, JL_BAND_PX + 2)
  c.globalAlpha = 1
}

function drawTimelineRowClipBars(d: PanelRowsDrawCtx, row: Model['rows'][number], y: number, merged: boolean, laneLocked = false): void {
  const { c, col, kinds, rowH, t0, t1, X, pps, keys } = d
  const disabledHatch = c.createPattern(hatchTile(col.muted), 'repeat')
  const lockedHatch = c.createPattern(hatchTile(col.accent), 'repeat')
  for (let i = firstAfter(row, t0); i < row.length && row[i].x0 < t1; i++) {
    const b = row[i]
    const x = X(b.x0)
    const w = Math.max(1, (b.x1 - b.x0) * pps - (merged ? 0 : 1))
    const sel = b.ref !== null && keys.has(b.key)
    const disabled = !!b.clip.disabled
    // Disabled / locked: dimmed body + hatch (not colour alone) so every theme stays readable.
    c.globalAlpha = (b.ref ? 1 : 0.55) * (b.opacity === undefined ? 1 : 0.25 + 0.5 * b.opacity) * (disabled || laneLocked ? 0.45 : 1)
    c.fillStyle = b.item ? kinds[b.item.kind] : '#000' // design-check-allow: missing-media clip body
    c.fillRect(x, y + 2, w, rowH - 4)
    if (disabled) {
      c.globalAlpha = (b.ref ? 1 : 0.55) * 0.55
      c.fillStyle = disabledHatch ?? col.muted
      c.fillRect(x, y + 2, w, rowH - 4)
    } else if (laneLocked) {
      c.globalAlpha = (b.ref ? 1 : 0.55) * 0.45
      c.fillStyle = lockedHatch ?? withAlpha(col.accent, 0.35)
      c.fillRect(x, y + 2, w, rowH - 4)
    }
    if (b.clip.hold > 0 && b.holdAt < b.x1) {
      c.fillStyle = 'rgba(0,0,0,0.38)' // design-check-allow: hold shade drawn over clip colour
      c.fillRect(X(b.holdAt), y + 2, Math.max(1, (b.x1 - b.holdAt) * pps - 1), rowH - 4)
    }
    c.globalAlpha = 1
    if (b.cut) {
      c.fillStyle = col.danger
      c.fillRect(X(b.x1) - 2, y + 1, 2, rowH - 2)
    }
    if (sel) {
      c.strokeStyle = '#fff' // design-check-allow: selection outline on clip colour
      c.lineWidth = 2
      c.strokeRect(x + 1, y + 2, Math.max(1, w - 2), rowH - 4)
    }
    if (b.ref && rowH >= 18) drawJlStrip(c, b, y, rowH, X, sel, col.accent)
    if (w > 44 && rowH >= 18) {
      c.fillStyle = b.item ? readableInk(kinds[b.item.kind]) : '#fff' // design-check-allow: label ink on clip colour
      const badge = speedBadge(b.clip)
      const marks = `${disabled ? '[Off] ' : ''}${badge ? `[${badge}] ` : ''}${b.clip.flip ? '⇋ ' : ''}${b.clip.crop ? '⛶ ' : ''}`
      // the [n▤] alternates chip is drawn later by drawTimelineRowAltBadges (above thumbnails); leave room for it
      const chipW = alternateCount(b.clip) > 0 ? altChipWidth(c, alternateCount(b.clip)) + 3 : 0
      c.save()
      c.beginPath()
      c.rect(x + 3, y, w - 6 - ALT_EDGE_RESERVE * (alternateCount(b.clip) > 0 ? 1 : 0), rowH)
      c.clip()
      c.globalAlpha = disabled ? 0.85 : 1
      c.fillText(`${marks}${b.item ? displayTitle(b.item, b.clip) : nullSourceClipLabel(b.clip)}`, x + 4 + chipW, y + rowH / 2)
      c.restore()
    }
  }
}

function drawTimelineRowThumbs(
  d: PanelRowsDrawCtx,
  row: Model['rows'][number],
  y: number,
  visual: VisualSize,
  tileBudget: { left: number },
  requestDraw: () => void,
  laneLocked = false
): void {
  const { c, g, col, LABEL_W, rowH, t0, t1, X, pps, keys } = d
  for (const op of planRow(row, t0, t1, pps, rowH, tileBudget)) {
    const b = row[op.index]
    const item = b.item
    if (!item || item.missing) continue
    const img = rowThumb(item.path, requestDraw)
    if (!img || img === 'locked') continue
    const x = X(b.x0)
    const w = Math.max(1, (b.x1 - b.x0) * pps - 1)
    c.save()
    c.beginPath()
    c.rect(Math.max(x, LABEL_W), y + 2, Math.min(x + w, g.w) - Math.max(x, LABEL_W), rowH - 4)
    c.clip()
    // Locked lane: dim thumbnails the same way clip bars dim (Music row has no thumbs; hatch alone is enough there).
    c.globalAlpha =
      (b.ref ? 1 : 0.55) * (b.opacity === undefined ? 1 : 0.25 + 0.5 * b.opacity) * (b.clip.disabled ? 0.35 : 1) * (laneLocked ? 0.45 : 1)
    const strip = op.lod === 'strip' && item.naturalDuration && (item.kind === 'video' || item.kind === 'gif') ? stripFor(item.path, item.naturalDuration, requestDraw) : null
    for (const tx of op.xs) {
      if (strip) {
        const k = stripFrame(tx, op.tw, b.x0 * pps, pps, b.clip.in ?? 0, item.naturalDuration!)
        drawCoverPart(c, strip, (strip.naturalWidth / STRIP_FRAMES) * k, strip.naturalWidth / STRIP_FRAMES, LABEL_W + tx - g.sx, y + 2, op.tw, rowH - 4)
      } else drawCover(c, img, LABEL_W + tx - g.sx, y + 2, op.tw, rowH - 4)
    }
    c.restore()
    if (b.ref !== null && keys.has(b.key)) {
      c.strokeStyle = '#fff' // design-check-allow: selection outline on clip colour
      c.lineWidth = 2
      c.strokeRect(x + 1, y + 2, Math.max(1, w - 2), rowH - 4)
    }
  }
}

/** Accent hatch over clip bodies after thumbnails so a locked video lane reads locked (not only in gaps). */
function drawTimelineRowLockedHatch(d: PanelRowsDrawCtx, row: Model['rows'][number], y: number): void {
  const { c, col, rowH, t0, t1, X, pps } = d
  const lockedHatch = c.createPattern(hatchTile(col.accent), 'repeat')
  for (let i = firstAfter(row, t0); i < row.length && row[i].x0 < t1; i++) {
    const b = row[i]
    if (b.clip.disabled) continue
    const x = X(b.x0)
    const w = Math.max(1, (b.x1 - b.x0) * pps - 1)
    c.globalAlpha = (b.ref ? 1 : 0.55) * 0.45
    c.fillStyle = lockedHatch ?? withAlpha(col.accent, 0.35)
    c.fillRect(x, y + 2, w, rowH - 4)
  }
  c.globalAlpha = 1
}

/** Width kept free at a clip's right end for the stacked edges (also clear of the selected clip's trim grip). */
const ALT_EDGE_RESERVE = 16

function altChipWidth(c: CanvasRenderingContext2D, n: number): number {
  return Math.ceil(c.measureText(`${n}▤`).width) + 6
}

/**
 * Alternates signal, drawn after clip bars AND thumbnails so frames never cover it:
 * up to 2 stacked edges near the clip's right end (3 px, full alpha, 1 px contrast outline, any row height >= 8)
 * and an `[n▤]` chip with its own backing at the clip's left (rows >= 14 px), independent of the title label.
 */
function drawTimelineRowAltBadges(d: PanelRowsDrawCtx, row: Model['rows'][number], y: number): void {
  const { c, kinds, rowH, t0, t1, X, pps } = d
  if (rowH < 8) return
  for (let i = firstAfter(row, t0); i < row.length && row[i].x0 < t1; i++) {
    const b = row[i]
    const n = alternateCount(b.clip)
    if (n <= 0) continue
    const x = X(b.x0)
    const w = Math.max(1, (b.x1 - b.x0) * pps - 1)
    if (w <= 14) continue
    const fill = b.item ? kinds[b.item.kind] : '#000000' // design-check-allow: missing-media clip body
    const ink = readableInk(fill)
    const edge = ink === '#ffffff' ? '#000000' : '#ffffff' // design-check-allow: contrast outline opposite the readable ink
    c.lineWidth = 1
    for (let k = 0; k < Math.min(2, n); k++) {
      const ex = Math.round(x + w - 7 - k * 5)
      const ey = y + 3 + k
      const eh = Math.max(2, rowH - 6 - k * 2)
      c.fillStyle = ink
      c.fillRect(ex, ey, 3, eh)
      c.strokeStyle = edge
      c.strokeRect(ex - 0.5, ey - 0.5, 4, eh + 1)
    }
    const cw = altChipWidth(c, n)
    if (rowH >= 14 && w > cw + ALT_EDGE_RESERVE + 6) {
      const ch = Math.min(14, rowH - 6)
      const cx = Math.round(x + 3)
      const cy = Math.round(y + (rowH - ch) / 2)
      c.fillStyle = fill
      c.fillRect(cx, cy, cw, ch)
      c.strokeStyle = ink
      c.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1)
      c.fillStyle = ink
      c.fillText(`${n}▤`, cx + 3, y + rowH / 2)
    }
  }
}

/**
 * High-fps conform badge (CE-slowmo-conform): drawn after bars + thumbnails so frames never cover it.
 * Opaque chip with readable ink so Mirage / Light / High contrast stay legible.
 */
function drawTimelineRowConformBadges(d: PanelRowsDrawCtx, row: Model['rows'][number], y: number): void {
  const { c, kinds, rowH, t0, t1, X, pps } = d
  if (rowH < 14) return
  c.font = '10px system-ui, sans-serif'
  c.textBaseline = 'middle'
  for (let i = firstAfter(row, t0); i < row.length && row[i].x0 < t1; i++) {
    const b = row[i]
    const badge = speedBadge(b.clip)
    if (!badge) continue // Conform, Freeze, Boomerang, Rev, speed: all stay readable over thumbnails
    const x = X(b.x0)
    const w = Math.max(1, (b.x1 - b.x0) * pps - 1)
    const label = badge
    const cw = Math.ceil(c.measureText(label).width) + 8
    const altW = alternateCount(b.clip) > 0 ? altChipWidth(c, alternateCount(b.clip)) + 3 : 0
    if (w <= cw + altW + 8) continue
    const fill = b.item ? kinds[b.item.kind] : '#000000' // design-check-allow: missing-media clip body
    const ink = readableInk(fill)
    const ch = Math.min(14, rowH - 6)
    const cx = Math.round(x + 3 + altW)
    const cy = Math.round(y + (rowH - ch) / 2)
    c.fillStyle = fill
    c.fillRect(cx, cy, cw, ch)
    c.strokeStyle = ink
    c.strokeRect(cx + 0.5, cy + 0.5, cw - 1, ch - 1)
    c.fillStyle = ink
    c.fillText(label, cx + 4, y + rowH / 2)
  }
}

function drawTimelineRowDecor(d: PanelRowsDrawCtx, row: Model['rows'][number], y: number, r: number, model: Model, hatch: CanvasPattern | null): void {
  const { c, col, rowH, t0, t1, X, pps } = d
  c.fillStyle = col.accent
  for (let i = firstAfter(row, t0); i < row.length && row[i].x0 < t1; i++) {
    const b = row[i]
    if (!b.clip.look?.length && !b.clip.dynamic) continue
    c.globalAlpha = b.ref ? 1 : 0.55
    c.fillRect(X(b.x0), y + rowH - 5, Math.max(1, (b.x1 - b.x0) * pps - 1), 3)
  }
  c.globalAlpha = 1
  for (const s of model.shorts) {
    if (s.row !== r || s.to < t0 || s.from > t1) continue
    c.fillStyle = hatch ?? col.danger
    c.fillRect(X(s.from), y + 2, (s.to - s.from) * pps, rowH - 4)
  }
  for (const o of model.overs) {
    if (o.row !== r || o.at < t0 || o.at > t1 + 1) continue
    const x = X(o.at)
    c.fillStyle = col.danger
    c.beginPath()
    c.moveTo(x, y + 2)
    c.lineTo(x - 7, y + 2)
    c.lineTo(x, y + 9)
    c.fill()
    if (o.hidden && rowH >= 18) {
      c.font = 'bold 9px system-ui, sans-serif'
      c.textAlign = 'right'
      c.fillText(`+${o.hidden}`, x - 3, y + rowH - 6)
      c.textAlign = 'left'
      c.font = '10px system-ui, sans-serif'
    }
  }
}

function drawTimelinePanelRowOverlays(
  c: CanvasRenderingContext2D,
  g: { w: number; h: number; sx: number; sy: number },
  col: Record<string, string>,
  LABEL_W: number,
  rowsTop: number,
  rowsBottom: number,
  firstRow: number,
  lastRow: number,
  rowH: number,
  t0: number,
  t1: number,
  X: (t: number) => number,
  pps: number,
  d: Drag | null,
  posOf: Map<number, number>,
  spans: { id: string; from: number; to: number; index: number }[],
  panelsOpen: boolean,
  shownRows: number[],
  selectedScenes: string[],
  a: Arrangement,
  scenes: SceneInfo[] | undefined,
  model: Model
): void {
  for (const j of model.joins) {
    const jp = posOf.get(j.row)
    if (jp === undefined || jp < firstRow || jp > lastRow || j.to < t0 || j.from > t1) continue
    const y = rowsTop + jp * rowH - g.sy
    drawJoin(c, j, X, y, rowH, j.short ? col.danger : '#fff') // design-check-allow: join marker on clip colour
  }
  c.strokeStyle = col.muted
  c.lineWidth = 1
  c.globalAlpha = 0.6
  for (const s of a.scenes) {
    if (s.start <= t0 || s.start > t1) continue
    const x = Math.round(X(s.start)) + 0.5
    c.beginPath()
    c.moveTo(x, rowsTop)
    c.lineTo(x, rowsBottom)
    c.stroke()
  }
  c.globalAlpha = 1
  if (spans.length && panelsOpen) {
    const sp = spans
    let lo = 0
    let hi = sp.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (sp[mid].to <= t0) lo = mid + 1
      else hi = mid
    }
    const bodyH = Math.min(rowsBottom, rowsTop + shownRows.length * rowH - g.sy) - rowsTop
    for (let i = lo; i < sp.length && sp[i].from < t1; i++) {
      const x0 = X(sp[i].from)
      const w = Math.max(2, (sp[i].to - sp[i].from) * pps - 1)
      const on = selectedScenes.includes(sp[i].id)
      c.fillStyle = col.panel
      c.fillRect(x0, rowsTop, w, bodyH)
      c.fillStyle = on ? withAlpha(col.accent, 0.3) : col.panel2
      c.fillRect(x0, rowsTop + 1, w, Math.max(rowH, 18) - 2)
      c.strokeStyle = on ? col.accent : col.border
      c.strokeRect(x0 + 0.5, rowsTop + 1.5, w - 1, Math.max(rowH, 18) - 3)
      if (w > 36) {
        const sc = a.scenes[sp[i].index]
        const info = scenes?.[sp[i].index]
        c.save()
        c.beginPath()
        c.rect(Math.max(x0, LABEL_W) + 2, rowsTop, w - 4, Math.max(rowH, 18))
        c.clip()
        c.fillStyle = col.text
        c.fillText("▸ " + collapsedHeader(info?.label ?? "Scene " + (sp[i].index + 1), sc.duration, clipCount(sc)), Math.max(x0, LABEL_W) + 4, rowsTop + Math.max(rowH, 18) / 2)
        c.restore()
      }
    }
  }
  if (d?.kind === 'move' && d.marker) {
    const y = rowsTop + (posOf.get(d.marker.row) ?? 0) * rowH - g.sy
    c.fillStyle = d.target ? col.accent : col.danger
    c.fillRect(X(d.marker.t) - 1.5, y - 1, 3, rowH + 2)
  }
  if (d?.kind === 'marquee' && d.moved) {
    const pa = posOf.get(d.r0) ?? 0
    const pb = posOf.get(d.r1) ?? 0
    const ya = rowsTop + Math.min(pa, pb) * rowH - g.sy
    const yb = rowsTop + (Math.max(pa, pb) + 1) * rowH - g.sy
    c.fillStyle = withAlpha(col.accent, 0.18)
    c.strokeStyle = col.accent
    const xa = X(Math.min(d.t0, d.t1))
    const xb = X(Math.max(d.t0, d.t1))
    c.fillRect(xa, ya, xb - xa, yb - ya)
    c.strokeRect(xa + 0.5, ya + 0.5, xb - xa - 1, yb - ya - 1)
  }
  if ((d?.kind === 'trim' || ((d?.kind === 'text' || d?.kind === 'bgshift' || d?.kind === 'stretch' || d?.kind === 'layer') && d.moved)) && d.snapAt !== null) {
    c.strokeStyle = col.accent
    c.setLineDash([3, 3])
    c.beginPath()
    c.moveTo(Math.round(X(d.snapAt)) + 0.5, rowsTop)
    c.lineTo(Math.round(X(d.snapAt)) + 0.5, rowsBottom)
    c.stroke()
    c.setLineDash([])
  }
}

/** Panel rows through drag feedback (extracted from drawRef.current). */
function drawTimelinePanelRows(c: CanvasRenderingContext2D,
  g: { w: number; h: number; sx: number; sy: number },
  col: Record<string, string>,
  kinds: Record<string, string>,
  LABEL_W: number,
  rowsTop: number,
  rowsBottom: number,
  firstRow: number,
  lastRow: number,
  rowList: number[],
  rowH: number,
  model: Model,
  t0: number,
  t1: number,
  X: (t: number) => number,
  pps: number,
  visual: VisualSize | null,
  keys: ReadonlySet<string>,
  d: Drag | null,
  tileBudget: { left: number },
  requestDraw: () => void,
  posOf: Map<number, number>,
  spans: { id: string; from: number; to: number; index: number }[],
  panelsOpen: boolean,
  shownRows: number[],
  selectedScenes: string[],
  a: Arrangement,
  scenes: SceneInfo[] | undefined,
  headerH: number,
  laneFlagsAt?: (row: number) => { locked?: boolean; syncLock?: boolean }
): void {
  c.save()
  c.beginPath()
  c.rect(LABEL_W, rowsTop, g.w - LABEL_W, rowsBottom - rowsTop)
  c.clip()
  const hatch = c.createPattern(hatchTile(col.danger), 'repeat')
  c.font = '10px system-ui, sans-serif'
  c.textBaseline = 'middle'
  const rowCtx: PanelRowsDrawCtx = { c, g, col, kinds, LABEL_W, rowH, t0, t1, X, pps, keys }
  for (let p = firstRow; p <= lastRow; p++) {
    const r = rowList[p]
    const y = rowsTop + p * rowH - g.sy
    c.fillStyle = col.bg
    c.fillRect(LABEL_W, y + 1, g.w - LABEL_W, rowH - 2)
    const row = model.rows[r]
    const merged = row.length * 2 > (t1 - t0) * pps
    const laneLocked = laneFlagsAt?.(r)?.locked === true
    drawTimelineRowClipBars(rowCtx, row, y, merged, laneLocked)
    if (visual) drawTimelineRowThumbs(rowCtx, row, y, visual, tileBudget, requestDraw, laneLocked)
    // Hatch again after thumbnails so lock state covers filmstrip frames (same accent hatch as Music).
    if (laneLocked) drawTimelineRowLockedHatch(rowCtx, row, y)
    drawTimelineRowAltBadges(rowCtx, row, y)
    drawTimelineRowConformBadges(rowCtx, row, y)
    drawTimelineRowDecor(rowCtx, row, y, r, model, hatch)
  }
  drawTimelinePanelRowOverlays(c, g, col, LABEL_W, rowsTop, rowsBottom, firstRow, lastRow, rowH, t0, t1, X, pps, d, posOf, spans, panelsOpen, shownRows, selectedScenes, a, scenes, model)
  c.restore()
}


/** Label column beside panel rows. */
function drawTimelinePanelLabels(c: CanvasRenderingContext2D,
  g: { w: number; h: number; sy: number },
  col: Record<string, string>,
  v: (name: string, fallback: string) => string,
  LABEL_W: number,
  rowsTop: number,
  rowsBottom: number,
  firstRow: number,
  lastRow: number,
  rowList: number[],
  rowH: number,
  model: Model,
  project: Project,
  headerCtl: (r: number) => { sub?: string; btns?: boolean; lockBtns?: boolean; trackBtns?: boolean },
  laneFlagsAt: ((row: number) => { locked?: boolean; syncLock?: boolean; hidden?: boolean; color?: string }) | undefined,
  playheadSec: number,
  requestDraw: () => void,
  chipFocus: { row: number; kind: 'lock' | 'sync' } | null = null
  ): void {
  // Labels column
  c.fillStyle = col.panel
  c.fillRect(0, 0, LABEL_W, g.h)
  c.fillStyle = col.muted
  c.font = '11px system-ui, sans-serif'
  c.textBaseline = 'middle'
  c.save()
  c.beginPath()
  c.rect(0, rowsTop, LABEL_W, rowsBottom - rowsTop)
  c.clip()
  const mCols = meterColors(col)
  const reduce = reduceMotionOn()
  const now = performance.now()
  const showMeter = LABEL_W >= 72 && rowH >= 16
  for (let p = firstRow; p <= lastRow; p++) {
    const r = rowList[p]
    const y = rowsTop + p * rowH - g.sy
    const flags = laneFlagsAt?.(r) ?? {}
    // Locked lane: tint the header so lock state is visible without reading the tiny chip.
    if (flags.locked) {
      c.fillStyle = withAlpha(col.accent, 0.16)
      c.fillRect(TRACK_BAND_W, y + 1, LABEL_W - TRACK_BAND_W, rowH - 2)
    }
    const mark = model.mirrors.has(r) ? ' =' : ''
    // One naming source for Video + Music Video (F23): timelinePanelLabel.
    const full = `${timelinePanelLabel(r, project.panels[r])}${mark}`
    // Named "Panel 3 - Name" shortens to "P3 - Name" when the column is tight; role names (Main / B-roll) stay as-is.
    const text = c.measureText(full).width <= LABEL_W - 10 ? full : `${full.replace('Panel ', 'P')}`
    const hdr = headerCtl(r)
    const nBtn = hdr.btns ? (hdr.trackBtns ? 6 : hdr.lockBtns ? 4 : 2) : 0
    const lockGlyph = flags.locked ? 12 : 0
    const meterGap = showMeter ? METER_W + 3 : 0
    const nameW = LABEL_W - 10 - lockGlyph - meterGap - (nBtn ? nBtn * HDR_BTN_W + (nBtn - 1) * 2 + 4 : 0)
    const cfgR = project.panels[r]
    const nameX = 6 + TRACK_BAND_W + lockGlyph + meterGap
    const nameY = y + rowH / (hdr.sub ? 3 : 2)
    if (flags.locked) {
      strokeHeaderIcon(c, ICON_PATHS.lock, 6 + TRACK_BAND_W + meterGap + 5, nameY, 10, col.accent)
    }
    c.fillStyle = flags.hidden ? withAlpha(col.muted, 0.55) : col.muted
    c.fillText(fitText(c, text, nameW), nameX, nameY)
    if (hdr.sub) {
      c.font = '9px system-ui, sans-serif'
      c.fillText(fitText(c, hdr.sub, nameW), nameX, y + (rowH * 2) / 3)
      c.font = '11px system-ui, sans-serif'
    }
    if (hdr.btns) {
      // From the right: S, M, then (when wide) H + colour + sync + lock (never L/Y letters).
      const by = y + rowH / 2 - HDR_BTN_H / 2
      const kinds = hdr.trackBtns
        ? (['S', 'M', 'H', 'color', 'sync', 'lock'] as const)
        : hdr.lockBtns
          ? (['S', 'M', 'sync', 'lock'] as const)
          : (['S', 'M'] as const)
      const on = hdr.trackBtns
        ? [!!cfgR?.solo, !!cfgR?.mute, !!flags.hidden, !!flags.color, !!flags.syncLock, !!flags.locked]
        : hdr.lockBtns
          ? [!!cfgR?.solo, !!cfgR?.mute, !!flags.syncLock, !!flags.locked]
          : [!!cfgR?.solo, !!cfgR?.mute]
      kinds.forEach((kind, i) => {
        const bx = LABEL_W - 4 - (i + 1) * HDR_BTN_W - i * 2
        const focused = !!chipFocus && chipFocus.row === r && (kind === 'lock' || kind === 'sync') && chipFocus.kind === kind
        drawLaneHeaderChip(c, col, bx, by, kind, on[i], kind === 'color' ? flags.color : undefined, focused)
      })
      c.fillStyle = col.muted
    }
    // Per-lane meter from preview.waveform at the playhead (video-only safe; mute → silent).
    if (showMeter) {
      const st = laneMeterOf(`panel:${r}`)
      const muted = !!cfgR?.mute || !!flags.hidden
      let wave: Uint8Array | null = null
      let sourceT = 0
      if (!muted) {
        const row = model.rows[r] ?? []
        const i = firstAfter(row, playheadSec)
        const b = row[i]
        if (b && b.x0 <= playheadSec && playheadSec < b.x1) {
          const item = b.item
          if (item && !item.missing && item.hasAudio !== false && item.kind === 'video') {
            wave = peaksFor(item.path, requestDraw)
            sourceT = (b.clip.in ?? 0) + (playheadSec - b.x0)
          }
        }
      }
      tickLaneMeter(st, muted ? null : wave, sourceT, now, { reduceMotion: reduce })
      drawLaneHeaderMeter(c, TRACK_BAND_W + 1, y + 2, METER_W, rowH - 4, st, mCols)
    }
    // Track colour band: named lane colour when set, else theme slot (same as Music arrangement).
    c.fillStyle = flags.color ?? v(trackSlotVar(p), '#888') // design-check-allow: theme variable fallback
    c.fillRect(0, y + 1, TRACK_BAND_W, rowH - 2)
    c.fillStyle = col.muted
  }
  c.restore()
}


/** Ruler ticks, sections, markers, scene row. */
function drawTimelineRulerMarkers(
  c: CanvasRenderingContext2D,
  g: { w: number; h: number },
  col: Record<string, string>,
  LABEL_W: number,
  headerH: number,
  rulerH: number,
  secH: number,
  pps: number,
  t0: number,
  t1: number,
  X: (t: number) => number,
  mkLayer: HTMLDivElement | null | undefined,
  d: Drag | null,
  a: Arrangement
): void {
  c.save()
  c.beginPath()
  c.rect(LABEL_W, 0, g.w - LABEL_W, headerH)
  c.clip()
  mkLayer?.classList.toggle('mk-dragging', d?.kind === 'marker' && d.moved === true)
  for (const m of a.markers ?? []) {
    const dragged = d?.kind === 'marker' && d.id === m.id && d.moved
    const mt = dragged ? d.to : m.t
    const me = m.end !== undefined ? m.end + (mt - m.t) : undefined
    if ((me ?? mt) < t0 || mt > t1) continue
    const x = X(mt)
    c.fillStyle = m.color
    if (me !== undefined) {
      c.globalAlpha = 0.45
      c.fillRect(x, rulerH - 4, Math.max(2, (me - mt) * pps), 4)
      c.globalAlpha = 1
    }
    if (!dragged) continue
    c.beginPath()
    c.moveTo(x - 4, rulerH - 9)
    c.lineTo(x + 4, rulerH - 9)
    c.lineTo(x, rulerH)
    c.closePath()
    c.fill()
    c.globalAlpha = dragged ? 0.9 : 0.35
    c.fillRect(Math.round(x) - 0.5, rulerH, 1, g.h - rulerH)
    c.globalAlpha = 1
    if (m.name && pps * 1 > 40) {
      c.font = '9px system-ui, sans-serif'
      const w = Math.min(90, c.measureText(m.name).width + 4)
      c.fillStyle = col.panel
      c.fillRect(x + 5, secH + 1, w, 9)
      c.fillStyle = m.color
      c.fillText(fitText(c, m.name, 86), x + 7, secH + 6)
      c.font = '10px system-ui, sans-serif'
    }
  }
  c.restore()
}

function drawTimelineRulerSceneRow(
  c: CanvasRenderingContext2D,
  g: { w: number; h: number },
  col: Record<string, string>,
  LABEL_W: number,
  rulerH: number,
  pps: number,
  t0: number,
  t1: number,
  X: (t: number) => number,
  a: Arrangement,
  selectedScenes: string[],
  scenes: SceneInfo[] | undefined,
  collapsedIds: ReadonlySet<string>,
  model: Model
): void {
  const y = rulerH
  for (let i = 0; i < a.scenes.length; i++) {
    const s = a.scenes[i]
    if (s.start + s.duration < t0 || s.start > t1) continue
    const x = X(s.start)
    const w = Math.max(1, s.duration * pps - 1)
    const on = selectedScenes.includes(s.id)
    c.fillStyle = on ? withAlpha(col.accent, 0.35) : col.panel2
    c.fillRect(x, y + 1, w, SCENE_H - 2)
    c.strokeStyle = on ? col.accent : col.border
    c.strokeRect(x + 0.5, y + 1.5, w - 1, SCENE_H - 3)
    if (w > 30) {
      c.save()
      c.beginPath()
      c.rect(x + 2, y, w - 4, SCENE_H)
      c.clip()
      c.fillStyle = col.text
      const info = scenes?.[i]
      c.fillText((collapsedIds.has(s.id) ? '▸ ' : '') + (info ? `${info.label} · ${info.layout}` : `Scene ${i + 1}`), x + 4, y + SCENE_H / 2)
      c.restore()
    }
  }
  c.save()
  c.beginPath()
  c.rect(LABEL_W, y, g.w - LABEL_W, SCENE_H)
  c.clip()
  for (const j of model.joins) if (j.row === -1 && j.to >= t0 && j.from <= t1) drawJoin(c, j, X, y, SCENE_H, j.short ? col.danger : col.accent)
  c.restore()
}

function drawTimelineRulerBands(c: CanvasRenderingContext2D,
  g: { w: number; h: number },
  col: Record<string, string>,
  LABEL_W: number,
  headerH: number,
  rulerH: number,
  secH: number,
  pps: number,
  t0: number,
  t1: number,
  X: (t: number) => number,
  sections: { name: string; from: number; to: number; color: string }[],
  mkLayer: HTMLDivElement | null | undefined,
  d: Drag | null,
  a: Arrangement,
  showScenes: boolean,
  selectedScenes: string[],
  scenes: SceneInfo[] | undefined,
  collapsedIds: ReadonlySet<string>,
  model: Model,
  roll: boolean): void {
  // Ruler
  c.fillStyle = col.panel
  c.fillRect(LABEL_W, 0, g.w - LABEL_W, headerH)
  const step = tickStepFor(pps)
  c.fillStyle = col.muted
  c.strokeStyle = col.border
  c.font = '10px ui-monospace, Consolas, system-ui, sans-serif'
  // Ruler baseline, minor ticks (quarter steps, when they are at least 6 px apart) and tall major ticks with the label beside them.
  if (rulerH > 0) {
    c.beginPath()
    c.moveTo(LABEL_W, rulerH - 0.5)
    c.lineTo(g.w, rulerH - 0.5)
    c.stroke()
  }
  const minor = step / 4
  if (rulerH > 0 && minor * pps >= 6) {
    c.beginPath()
    for (let t = Math.floor(t0 / minor) * minor; t <= t1 + minor; t += minor) {
      const x = Math.round(X(t)) + 0.5
      if (x < LABEL_W - 1) continue
      c.moveTo(x, rulerH - 3)
      c.lineTo(x, rulerH)
    }
    c.stroke()
  }
  for (let t = Math.floor(t0 / step) * step; rulerH > 0 && t <= t1 + step; t += step) {
    const x = Math.round(X(t)) + 0.5
    if (x < LABEL_W - 1) continue
    c.beginPath()
    c.moveTo(x, secH + 3)
    c.lineTo(x, rulerH)
    c.stroke()
    c.fillText(tickLabel(t, step), x + 4, secH + RULER_H / 2)
  }
  // Section strip: one band per named range marker (Intro / Road / Coast), name inside when it fits.
  if (secH) {
    c.font = '9px system-ui, sans-serif'
    for (const s of sections) {
      if (s.to < t0 || s.from > t1) continue
      const x0 = Math.max(LABEL_W, X(s.from))
      const x1 = Math.min(g.w, X(s.to))
      if (x1 <= x0) continue
      c.globalAlpha = 0.55
      c.fillStyle = s.color
      c.fillRect(x0, 1, Math.max(1, x1 - x0 - 1), secH - 2)
      c.globalAlpha = 1
      c.fillStyle = readableInk(s.color)
      c.save()
      c.beginPath()
      c.rect(x0, 0, x1 - x0, secH)
      c.clip()
      c.fillText(s.name, x0 + 4, secH / 2)
      c.restore()
    }
    c.font = '10px system-ui, sans-serif'
    c.fillStyle = col.muted
  }
  drawTimelineRulerMarkers(c, g, col, LABEL_W, headerH, rulerH, secH, pps, t0, t1, X, mkLayer, d, a)
  if (showScenes) drawTimelineRulerSceneRow(c, g, col, LABEL_W, rulerH, pps, t0, t1, X, a, selectedScenes, scenes, collapsedIds, model)
}


/** Open Music group row. */
function drawTimelineMusicOpen(c: CanvasRenderingContext2D,
  g: { w: number },
  col: Record<string, string>,
  LABEL_W: number,
  my: number,
  editable: boolean,
  music: ReturnType<typeof placedMusic>,
  project: Project,
  t0: number,
  t1: number,
  X: (t: number) => number,
  pps: number,
  musicSel: string | null,
  requestDraw: () => void,
  a: Arrangement,
  musicEnd: number,
  fps: number,
  waveformZoom: number,
  playheadSec: number
): void {
  c.fillStyle = col.panel
  c.fillRect(0, my, g.w, MUSIC_H)
  // Track header: colour band, name, sub-label and M/S (+ hide/colour/lock when wide).
  const mixM = project.render.audioMix
  const mBtns = editable && LABEL_W >= 120
  const mLock = mBtns && LABEL_W >= 150
  const mTrack = mLock && LABEL_W >= 186
  const mBtnN = mBtns ? (mTrack ? 6 : mLock ? 4 : 2) : 0
  const musicLocked = a.musicLocked === true
  const musicHidden = a.musicHidden === true
  const showMeter = LABEL_W >= 72
  const meterGap = showMeter ? METER_W + 3 : 0
  if (musicLocked) {
    c.fillStyle = withAlpha(col.accent, 0.16)
    c.fillRect(TRACK_BAND_W, my + 1, LABEL_W - TRACK_BAND_W, MUSIC_H - 2)
  }
  const lockGlyph = musicLocked ? 12 : 0
  const mNameW = LABEL_W - 10 - lockGlyph - meterGap - (mBtnN ? mBtnN * HDR_BTN_W + (mBtnN - 1) * 2 + 4 : 0)
  c.fillStyle = a.musicColor ?? col.audio
  c.fillRect(0, my + 1, TRACK_BAND_W, MUSIC_H - 2)
  const nameX = 6 + TRACK_BAND_W + lockGlyph + meterGap
  if (musicLocked) strokeHeaderIcon(c, ICON_PATHS.lock, 6 + TRACK_BAND_W + meterGap + 5, my + MUSIC_H / 3, 10, col.accent)
  c.fillStyle = musicHidden ? withAlpha(col.muted, 0.55) : col.muted
  c.font = '11px system-ui, sans-serif'
  c.fillText('Music', nameX, my + MUSIC_H / 3)
  c.font = '9px system-ui, sans-serif'
  c.fillText(fitText(c, music.length ? `${music.length} track${music.length === 1 ? '' : 's'}` : 'No music', mNameW), nameX, my + (MUSIC_H * 2) / 3 + 1)
  c.font = '10px system-ui, sans-serif'
  if (mBtns) {
    const by = my + MUSIC_H / 2 - HDR_BTN_H / 2
    // From the right: S, M, then (when wide) H + colour + sync + lock for the music lane.
    const kinds = mTrack
      ? (['S', 'M', 'H', 'color', 'sync', 'lock'] as const)
      : mLock
        ? (['S', 'M', 'sync', 'lock'] as const)
        : (['S', 'M'] as const)
    const on = mTrack
      ? [!!mixM?.musicSolo, !!mixM?.musicMute, musicHidden, !!a.musicColor, !!a.musicSyncLock, !!a.musicLocked]
      : mLock
        ? [!!mixM?.musicSolo, !!mixM?.musicMute, !!a.musicSyncLock, !!a.musicLocked]
        : [!!mixM?.musicSolo, !!mixM?.musicMute]
    kinds.forEach((kind, i) => {
      const bx = LABEL_W - 4 - (i + 1) * HDR_BTN_W - i * 2
      drawLaneHeaderChip(c, col, bx, by, kind, on[i], kind === 'color' ? a.musicColor : undefined)
    })
    c.fillStyle = col.muted
  }
  // Music-lane meter from the same preview.waveform peaks (never starts the audio service).
  lastMusicWaveHalfMax = 0
  if (showMeter) {
    const st = laneMeterOf('music')
    const laneMuted = !!mixM?.musicMute || musicHidden
    let wave: Uint8Array | null = null
    let sourceT = 0
    if (!laneMuted) {
      const hit = music.find((m) => playheadSec >= m.start && playheadSec < m.start + m.clip.duration)
      const track = hit ? project.audio.find((tr) => tr.id === hit.clip.sourceId) : undefined
      if (track && hit) {
        wave = peaksFor(track.path, requestDraw)
        sourceT = hit.clip.in + (playheadSec - hit.start)
      }
    }
    tickLaneMeter(st, laneMuted ? null : wave, sourceT, performance.now(), { reduceMotion: reduceMotionOn() })
    lastMusicMeterPeak = st.sample.peak
    lastMusicMeterRms = st.sample.rms
    drawLaneHeaderMeter(c, TRACK_BAND_W + 1, my + 2, METER_W, MUSIC_H - 4, st, meterColors(col))
  } else {
    lastMusicMeterPeak = 0
    lastMusicMeterRms = 0
  }
  c.save()
  c.beginPath()
  c.rect(LABEL_W, my, g.w - LABEL_W, MUSIC_H)
  c.clip()
  c.fillStyle = col.bg
  c.fillRect(LABEL_W, my + 1, g.w - LABEL_W, MUSIC_H - 2)
  const top = my + 3
  const bh = MUSIC_H - 6
  const muted = !!project.render.audioMix?.musicMute || musicHidden
  const lockedHatch = musicLocked ? c.createPattern(hatchTile(col.accent), 'repeat') : null
  const half = bh / 2 - 1
  const light = isLightTheme()
  // Past-end wash under the waveform (not over it) so Light keeps readable ink (UIREVIEW #5).
  const end = a.duration
  const pastX = end > 0 && musicEnd > end ? X(end) : null
  music.forEach((m, i) => {
    const s = m.start
    const e = s + m.clip.duration
    if (e < t0 || s > t1) return
    const x = X(s)
    const w = Math.max(1, m.clip.duration * pps - 1)
    const sel = musicSel === m.clip.id
    const track = project.audio.find((tr) => tr.id === m.clip.sourceId)
    c.globalAlpha = clipFillAlpha(sel, muted) * (musicLocked ? 0.55 : 1)
    c.fillStyle = col.audio
    c.fillRect(x, top, w, bh)
    if (pastX !== null && e > end) {
      const sx = Math.max(x, pastX)
      const sw = Math.max(0, x + w - sx)
      if (sw > 0) {
        c.fillStyle = light ? 'rgba(15, 23, 42, 0.12)' : 'rgba(0,0,0,0.35)' // design-check-allow: past-end wash (theme-aware; must stay under waveform ink)
        c.fillRect(sx, top, sw, bh)
      }
    }
    if (musicLocked) {
      c.globalAlpha = 0.45
      c.fillStyle = lockedHatch ?? withAlpha(col.accent, 0.35)
      c.fillRect(x, top, w, bh)
    }
    c.globalAlpha = muted ? 0.4 : 0.95
    const wave = track ? peaksFor(track.path, requestDraw) : null
    if (wave) {
      const from = Math.max(Math.floor(x), LABEL_W)
      const to = Math.min(Math.ceil(x + w), g.w)
      const per = 100 / pps
      const mid = top + bh / 2
      // Light: darker ink over the soft past-end wash; dark themes keep accent audio colour.
      c.fillStyle = light ? col.text : col.audio
      for (let px = from; px < to; px++) {
        const tt = m.clip.in + (px - x) / pps
        const i0 = Math.max(0, Math.floor(tt * 100))
        const i1 = Math.min(wave.length, Math.max(i0 + 1, Math.floor(tt * 100 + per)))
        const stride = Math.max(1, Math.floor((i1 - i0) / 64))
        let peak = 0
        for (let k = i0; k < i1; k += stride) if (wave[k]! > peak) peak = wave[k]!
        const hh = waveHalfHeight(peak / 255, half, waveformZoom)
        if (hh > lastMusicWaveHalfMax) lastMusicWaveHalfMax = hh
        c.fillRect(px, mid - hh, 1, hh * 2)
      }
    }
    c.globalAlpha = 1
    const fadeIn = Math.max(m.clip.fadeIn ?? 0, m.crossfade)
    const fadeOut = Math.max(m.clip.fadeOut ?? 0, music[i + 1]?.crossfade ?? 0)
    c.strokeStyle = '#fff' // design-check-allow: fade line on clip colour
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(x, fadeIn > 0 ? top + bh : top)
    c.lineTo(X(s + fadeIn), top)
    c.lineTo(X(e - fadeOut), top)
    c.lineTo(X(e), fadeOut > 0 ? top + bh : top)
    c.stroke()
    if (m.crossfade > 0) {
      c.fillStyle = 'rgba(255,255,255,0.12)' // design-check-allow: crossfade shade on clip colour
      c.fillRect(x, top, m.crossfade * pps, bh)
    }
    if (sel) {
      c.strokeStyle = col.accent
      c.lineWidth = 2
      c.strokeRect(x + 1, top, Math.max(1, w - 2), bh)
    }
    if (w > 40) {
      c.save()
      c.beginPath()
      c.rect(x + 2, my, w - 4, MUSIC_H)
      c.clip()
      c.fillStyle = col.text
      c.fillText(`${muted ? '🔇 ' : ''}${m.clip.link ? (pieceLinkStatus(m.clip.id) === 'ok' ? '🔗 ' : '⚠ ') : ''}${track ? displayTitle(track, m.clip) : 'Missing track'}`, x + 4, my + 9)
      c.restore()
    }
  })
  if (pastX !== null) {
    c.fillStyle = col.danger
    c.fillRect(pastX - 1, my + 1, 2, MUSIC_H - 2)
  }
  c.restore()
}


/** A transition: a bow tie across its span, or a warning notch when it doesn't fit. */
function drawJoin(c: CanvasRenderingContext2D, j: JoinMark, X: (t: number) => number, y: number, h: number, color: string): void {
  const x = X(j.at)
  c.fillStyle = color
  if (j.short) {
    c.beginPath()
    c.moveTo(x - 4, y + 1)
    c.lineTo(x + 4, y + 1)
    c.lineTo(x, y + 7)
    c.fill()
    c.fillRect(x - 0.5, y + 1, 1, h - 2)
    return
  }
  const xa = Math.min(X(j.from), x - 2)
  const xb = Math.max(X(j.to), x + 2)
  c.globalAlpha = 0.45
  c.beginPath()
  c.moveTo(xa, y + 2)
  c.lineTo(xb, y + h - 2)
  c.lineTo(xb, y + 2)
  c.lineTo(xa, y + h - 2)
  c.closePath()
  c.fill()
  c.globalAlpha = 1
}

/** Stroke a shared Icon path (16×16 viewBox) centred at (cx, cy). */
function strokeHeaderIcon(c: CanvasRenderingContext2D, d: string, cx: number, cy: number, size: number, color: string): void {
  const p = new Path2D(d)
  c.save()
  c.translate(cx - size / 2, cy - size / 2)
  c.scale(size / 16, size / 16)
  c.strokeStyle = color
  c.lineWidth = 1.4
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.stroke(p)
  c.restore()
}

type LaneHeaderChipKind = 'S' | 'M' | 'H' | 'color' | 'sync' | 'lock'

/** Mute/solo/hide letters, colour swatch, or lock/sync icons; inactive ink uses text (not muted) for contrast. */
function drawLaneHeaderChip(
  c: CanvasRenderingContext2D,
  col: Record<string, string>,
  bx: number,
  by: number,
  kind: LaneHeaderChipKind,
  on: boolean,
  colorHex?: string,
  focused = false
): void {
  if (kind === 'color') {
    c.fillStyle = colorHex || col.panel2
    c.fillRect(bx, by, HDR_BTN_W, HDR_BTN_H)
    if (!colorHex) {
      c.strokeStyle = withAlpha(col.text, 0.55)
      c.strokeRect(bx + 0.5, by + 0.5, HDR_BTN_W - 1, HDR_BTN_H - 1)
    }
    return
  }
  c.fillStyle = on ? col.accent : col.panel2
  c.fillRect(bx, by, HDR_BTN_W, HDR_BTN_H)
  const ink = on ? col.bg : col.text
  c.globalAlpha = on ? 1 : 0.82
  if (kind === 'S' || kind === 'M' || kind === 'H') {
    c.fillStyle = ink
    c.textAlign = 'center'
    c.fillText(kind, bx + HDR_BTN_W / 2, by + HDR_BTN_H / 2)
    c.textAlign = 'left'
  } else {
    strokeHeaderIcon(c, kind === 'lock' ? ICON_PATHS.lock : ICON_PATHS.syncLock, bx + HDR_BTN_W / 2, by + HDR_BTN_H / 2, 12, ink)
  }
  c.globalAlpha = 1
  if (focused) {
    // Match CSS :focus-visible (2px accent ring outside the chip).
    c.strokeStyle = col.accent
    c.lineWidth = 2
    c.strokeRect(bx - 2, by - 2, HDR_BTN_W + 4, HDR_BTN_H + 4)
  }
}

const hatchTiles = new Map<string, HTMLCanvasElement>()
function hatchTile(color: string): HTMLCanvasElement {
  let t = hatchTiles.get(color)
  if (t) return t
  t = document.createElement('canvas')
  t.width = 8
  t.height = 8
  const c = t.getContext('2d')!
  c.fillStyle = 'rgba(0,0,0,0.6)' // design-check-allow: generated hatch pattern
  c.fillRect(0, 0, 8, 8)
  c.strokeStyle = color
  c.globalAlpha = 0.6
  c.beginPath()
  c.moveTo(0, 8)
  c.lineTo(8, 0)
  c.stroke()
  hatchTiles.set(color, t)
  return t
}

/** Relative brightness of #rrggbb (0..1), for text over a colour swatch. */
function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16)
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255
}

/** Thumbnails of background files for the band, loaded once each; 'locked' for protected files without one. */
const bgThumbs = new Map<string, HTMLImageElement | null | 'loading'>()
onProtectedThumbsForgotten(() => {
  for (const k of [...bgThumbs.keys()]) if (isProtectedPath(k)) bgThumbs.delete(k)
})
onThumbRefreshed((file) => {
  bgThumbs.delete(file)
})
function thumbFor(path: string, ready: () => void): HTMLImageElement | 'locked' | null {
  const t = bgThumbs.get(path)
  if (t === undefined) {
    bgThumbs.set(path, 'loading')
    void window.api
      .thumbnail(path)
      .then((p) => {
        if (!p) return bgThumbs.set(path, null)
        const img = new Image()
        img.onload = () => ready()
        img.onerror = () => bgThumbs.set(path, null)
        img.src = mediaUrl(p)
        bgThumbs.set(path, img)
      })
      .catch(() => bgThumbs.set(path, null))
      .finally(ready)
    return null
  }
  if (t === null) return isProtectedPath(path) ? 'locked' : null
  return t === 'loading' || !t.complete || !t.naturalWidth ? null : t
}

/** Thumbnails wanted by the frame being drawn; fetched a few at a time (only the cached thumbnail, never a transcode). */
const thumbQueue = new ThumbQueue()
/** A cached thumbnail for a clip in view; asks for a missing one through the queue. */
function rowThumb(path: string, ready: () => void): HTMLImageElement | 'locked' | null {
  const t = bgThumbs.get(path)
  if (t === undefined) {
    thumbQueue.want(path)
    queueMicrotask(() => pumpThumbs(ready))
    return null
  }
  if (t === null) return isProtectedPath(path) ? 'locked' : null
  return t === 'loading' || !t.complete || !t.naturalWidth ? null : t
}
function pumpThumbs(ready: () => void): void {
  for (const path of thumbQueue.take()) {
    if (bgThumbs.has(path)) {
      thumbQueue.done(path)
      continue
    }
    bgThumbs.set(path, 'loading')
    void window.api
      .thumbnail(path)
      .then((p) => {
        if (!p) return bgThumbs.set(path, null)
        const img = new Image()
        img.onload = () => ready()
        img.onerror = () => bgThumbs.set(path, null)
        img.src = mediaUrl(p)
        bgThumbs.set(path, img)
      })
      .catch(() => bgThumbs.set(path, null))
      .finally(() => {
        thumbQueue.done(path)
        ready()
      })
  }
}

/** Time-based filmstrip images (one wide picture per video or GIF), fetched one at a time for clips with room for a strip. */
const stripImgs = new Map<string, HTMLImageElement | null | 'loading'>()
const stripQueue = new ThumbQueue(1, 8)
// A protected strip is decrypted pixels: forgotten on lock like the protected thumbnails.
onProtectedThumbsForgotten(() => {
  for (const k of [...stripImgs.keys()]) if (isProtectedPath(k)) stripImgs.delete(k)
})
function stripFor(path: string, duration: number, ready: () => void): HTMLImageElement | null {
  const t = stripImgs.get(path)
  if (t === undefined) {
    stripQueue.want(path)
    queueMicrotask(() => {
      for (const p of stripQueue.take()) {
        if (stripImgs.has(p)) {
          stripQueue.done(p)
          continue
        }
        stripImgs.set(p, 'loading')
        if (stripImgs.size > 400) stripImgs.delete(stripImgs.keys().next().value!)
        void window.api
          .frameStrip(p, duration)
          .then((file) => {
            if (!file) return stripImgs.set(p, null)
            const img = new Image()
            img.onload = () => ready()
            img.onerror = () => stripImgs.set(p, null)
            img.src = mediaUrl(file)
            stripImgs.set(p, img)
          })
          .catch(() => stripImgs.set(p, null))
          .finally(() => {
            stripQueue.done(p)
            ready()
          })
      }
    })
    return null
  }
  return t === null || t === 'loading' || !t.complete || !t.naturalWidth ? null : t
}

/** Draws part of an image (a horizontal slice of a filmstrip) covering the box (centre crop). */
function drawCoverPart(c: CanvasRenderingContext2D, img: HTMLImageElement, sx: number, sw: number, x: number, y: number, w: number, h: number): void {
  if (w <= 0 || h <= 0 || sw <= 0) return
  const sh0 = img.naturalHeight
  const s = Math.max(w / sw, h / sh0)
  const cw = w / s
  const ch = h / s
  c.drawImage(img, sx + (sw - cw) / 2, (sh0 - ch) / 2, cw, ch, x, y, w, h)
}

/** Draws an image covering the box (centre crop). */
function drawCover(c: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number): void {
  if (w <= 0 || h <= 0) return
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / s
  const sh = h / s
  c.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
}

const LOCK_TIP = 'Locked for editing: it can’t be changed or dragged until unlocked. This is not password protection.'

/** An appearance's name, as in the Text panel's list. */
function occLabel(id: string, a: Arrangement): string {
  if (id === 'once' || id === 'range') return 'Appearance'
  if (/^n\d+$/.test(id)) return `Appearance ${id.slice(1)}`
  const i = a.scenes.filter((x) => !x.card).findIndex((x) => x.id === id)
  return i < 0 ? 'At a removed scene' : `Scene ${i + 1}`
}

/** The text's timing rule in words, with any local changes. */
function ruleText(t: TextScript, row: TrackRow): string {
  if (!isScheduled(t)) {
    const n = t.blocks.length
    const how = t.fit ? (t.fit.mode === 'scenes' ? 'fitted across scenes' : 'fitted into a range') : t.loop ? 'looping' : (t.repeat ?? 1) > 1 ? `played ${t.repeat} times` : ''
    return [n > 1 ? `${n.toLocaleString()} blocks` : '', how].filter(Boolean).join(' · ')
  }
  const sc = t.schedule
  const rule =
    sc.mode === 'once'
      ? 'Shows once'
      : sc.mode === 'scenes'
        ? `Every ${sc.every ?? 1} scene${(sc.every ?? 1) === 1 ? '' : 's'}`
        : sc.mode === 'seconds'
          ? `Every ${sc.every ?? 0} s`
          : sc.mode === 'continuous'
            ? 'Loops through its range'
            : 'Stays up through its range'
  const skipped = row.items.filter((i) => i.skipped).length
  const changed = row.items.filter((i) => i.changed).length
  const n = row.items.length - skipped
  return `${rule}${sc.duration && sc.mode !== 'continuous' && sc.mode !== 'whole' ? ` for ${sc.duration} s` : ''} · ${n.toLocaleString()} appearance${n === 1 ? '' : 's'}${skipped ? ` · ${skipped} skipped` : ''}${changed ? ` · ${changed} changed` : ''}${t.target === 'panel' ? `\nHidden in scenes without panel ${(t.panel ?? 0) + 1}` : ''}`
}

