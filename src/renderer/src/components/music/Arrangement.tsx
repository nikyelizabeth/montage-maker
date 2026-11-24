import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type MouseEvent as ReactMouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { patchCombinedAxis, useCombinedAxis } from '../../store/combinedAxis'
import { musicSeekedLinked, setLinkSampleRate } from '../../store/combinedPlayheadLink'
import { useTimelineView } from '../../store/timelineView'
import { combinedLabelW } from '../../../../shared/timelineView'
import { Button } from '../../ui/Button'
import { curvesForTrack, propLabel } from '../../../../shared/music/automationLane'
import { AutomationLane, AutomationLaneNotice, AutomationModeButton } from './AutomationLane'
import { TrackNotesButton } from '../notes/TrackNotesButton'
import { NotesLane } from '../notes/NotesLane'
import { NotesToggles } from '../notes/NotesToggles'
import { modulationOverlays } from '../../../../shared/music/modulation'
import { ModulationChip, ModulationOverlayLine } from './modulationOverlay'
import { AutomationVcaLanes } from './AutomationVcaLanes'
import { isPluginAutomationProp } from '../../../../shared/music/automation'
import { pluginLaneLabel, pluginLaneState } from '../../../../shared/music/automationPlugin'
import { useInstalledPlugins } from '../../store/plugins'
import { ContextMenu } from '../ContextMenu'
import { DAW_ADD_TRACK_CHOICES, runDawAddTrack } from '../../store/musicAddTrack'
import type { MenuItem } from '../Menu'
import type { MusicClip, MusicCommand, MusicSection } from '../../../../shared/music/model'
import { noteRects, trackIconGlyph } from '../../../../shared/musicUi'
import { TempoMap } from '../../../../shared/music/timebase'
import { snapSample, type SnapGrid } from '../../../../shared/music/snap'
import {
  barBeatLabel, clampPps, clipInRange, contentWidthPx, DEFAULT_PPS, dragClip, dragModeAt, EDGE_PX, pxToSample, rulerMarks, sampleToPx, visibleRange, zoomAround,
  type ClipGeom, type DragMode
} from '../../../../shared/music/arrangementView'
import {
  getEditMode,
  setEditMode,
  slipSourceByDelta,
  snapGridForEditMode,
  subscribeEditMode
} from '../../../../shared/music/editMode'
import { ArrangementSpotDialog } from './ArrangementSpotDialog'
import { MusicClipFitDialog } from './FitToLengthDialog'
import { AudioQuantizeDialog, audioQuantizeRefusal } from './AudioQuantizeDialog'
import { fitClipTarget } from '../../store/fitToLength'
import { stripArm } from '../../../../shared/music/recording'
import { armSafeReasonLabel, canArmRecordSafe, RECORD_SAFE_LABS_ID } from '../../../../shared/music/recordSafe'
import { recTrackArmPayload } from '../../store/musicRecord'
import type { ClipPeaksInput } from '../../../../shared/music/stripSilence'
import { useRecStrips } from '../../store/recStrips'
import { importAudioRefs } from '../../store/musicImport'
import { audioRefsFromLoopOrLibraryIds } from '../../store/loopCatalogue'
import { droppedItems, endDrag } from '../../store/dragPayload'
import { clipEnvelopeCommand, musicCommand } from '../../store/musicEdits'
import { musicCommandWithAutomationFollow } from '../../store/automationFollow'
import { registerCommands } from '../../store/commands'
import { loadStripSilenceInputs } from '../../store/stripSilencePeaks'
import { publishArrangementPps } from '../../store/samplePencil'
import {
  bundleFromSourceSection,
  exportSelectedTracksPackage,
  prepareImportApply,
  readSourceProjectMusicIpc
} from '../../store/trackTransferIpc'
import { BEAT_MAP_PLACE_EVENT, BEAT_MAPPING_LABS_ID } from './BeatMapPanel'
import { labsFlagEnabled } from '../LabsSettingsSection'
import { STRIP_SILENCE_LABS_ID, StripSilenceDialog } from './StripSilenceDialog'
import { CROSSFADE_EDITOR_LABS_ID, CrossfadeEditor } from './CrossfadeEditor'
import {
  TRACK_TRANSFER_LABS_ID,
  TrackImportDialog,
  type TrackImportDialogProps
} from './TrackImportDialog'
import { resolveCrossfadePair, type CrossfadePairInput } from '../../../../shared/music/crossfadeEditor'
import type { TrackTransferBundle } from '../../../../shared/music/trackTransfer'
import { musicSelection, setSelectedClips, setSelectedTrack, useMusicSelection } from '../../store/musicSelection'
import { commitMusicLoop, locateMusic, musicLoop, musicPlayhead, setMusicLoop, useMusicLoop, useMusicPlayhead } from '../../store/musicTransport'
import { ClipWave, TakeLanesPanel } from './ArrangementLanes'
import { CLIP_GAIN_LANE_LABS_ID, ClipGainLane } from './ClipGainLane'
import { AddTrackButton, EmptyAddTrackPrimaries } from './AddTrackButton'
import { Dialog } from '../../ui/Dialog'
import { requestRemoveTrack } from '../../store/musicRemoveTrack'
import { RemoveTrackDialog } from './RemoveTrackDialog'
import {
  ArrangementOverviewRow,
  ArrangementRulerRows,
  ArrangementToolbarControls,
  arrangementCornerLabel,
  arrangementSectionsInner,
  readArrangementOverviewPref
} from './ArrangementUiParts'
import { arrangementClipDownSelect, arrangementClipUp, arrangementDragOver, arrangementKeyDown, arrangementScrollerScroll } from './ArrangementHandlers'
import * as projectStore from '../../store/project'
import { getHeights, putHeights, useTrackHeights } from '../../store/trackHeights'
import { getTrackGroups, putTrackGroups, useTrackGroups } from '../../store/trackGroups'
import { TrackGroupHeader } from '../TrackGroupHeader'
import { RULER_H, TRACK_BAND_W, trackSlotVar } from '../../../../shared/timelineVisuals'
import { OverviewStrip } from '../OverviewStrip'
import { Playhead as PlayheadMark, usePlayheadScrub, LoopRange, InOutFlag, MarkerPin, HoverLine, TrimHandle, trimBubbleText, type PlayheadScrub } from '../../ui'
import { OPEN_LOWER_EVENT } from '../../store/lowerPanel'
import { TrackInstrumentButton } from './TrackInstrumentButton'
import { heightOf, isCompact, laneAtHeights, nextPreset, pruneHeights, setTrackHeight, setTrackPreset, type TrackHeights } from '../../../../shared/music/trackHeights'
import {
  expandForTrack,
  groupMusicTracks,
  isCollapsed,
  musicGroupKey,
  sectionKey,
  toggleCollapsed,
  toggleSectionGroups,
  type MusicGroupId
} from '../../../../shared/trackGroups'

/**
 * Arrangement of the Music Studio (DAW-B9b): track headers (name, mute, solo), a ruler (bars/beats or seconds), virtualised
 * lanes with waveform clips, the playhead (from transportState via the shared transport store), click-to-locate, a loop range
 * (Shift-drag on the ruler), and move / trim of clips with snapping. Every edit is one `moveClip` / `trimClip` / `removeClip` /
 * `setTrack` command in the single project history (scope `music`), so Undo and Redo work as everywhere else. Docked inside
 * the Music workspace only. Zoom and scroll are the arrangement's own, independent from the video timeline.
 */
const HEADER_W_DEFAULT = 176
const mmss = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
/** Height of a read-only automation lane under its track (UX-fidelity-music-g cp1). */
const AUTO_H = 40

interface Drag {
  id: string
  mode: DragMode | 'slip'
  trackIndex: number
  startX: number
  origin: ClipGeom
  edges: number[]
  sourceSamples?: number
  moved: boolean
}
interface Preview extends ClipGeom { id: string; trackIndex: number }

/** Keeps pointer events on the element during a drag; a pointer the browser no longer knows (a cancelled touch) just isn't captured. */
function capture(e: React.PointerEvent<HTMLElement>): void {
  try {
    e.currentTarget.setPointerCapture(e.pointerId)
  } catch {
    /* not an active pointer */
  }
}

function Playhead({ sr, pps, scrub, headerW }: { sr: number; pps: number; scrub: PlayheadScrub; headerW: number }): React.JSX.Element {
  const pos = useMusicPlayhead()
  return (
    <PlayheadMark
      testId="arr-playhead"
      dataSample={pos}
      left={headerW + sampleToPx(pos, sr, pps)}
      dragging={scrub.dragging}
      bubble={scrub.bubble}
      snapTag={scrub.snapTag}
      onScrubStart={scrub.onScrubStart}
    />
  )
}

const FOLLOW_PLAYHEAD_KEY = 'mm.musicFollowPlayhead'

function readFollowPlayheadPref(): boolean {
  try {
    return localStorage.getItem(FOLLOW_PLAYHEAD_KEY) === '1'
  } catch {
    return false
  }
}

function persistFollowPlayheadPref(on: boolean): void {
  try {
    localStorage.setItem(FOLLOW_PLAYHEAD_KEY, on ? '1' : '0')
  } catch {
    /* view prefs only */
  }
}

/** Whole-edit overview above the arrangement; its own component so only it re-renders with the 60 Hz playhead. */
function ArrangementOverview({ section, sr, pps, scrollPx, viewW, endSample, onScrollTo, onZoom, follow }: { section: MusicSection; sr: number; pps: number; scrollPx: number; viewW: number; endSample: number; onScrollTo: (px: number) => void; onZoom: (dir: 'in' | 'out') => void; follow: boolean }): React.JSX.Element {
  const pos = useMusicPlayhead()
  // Follow: when the playhead leaves the visible range, bring it back to a quarter of the way in.
  useEffect(() => {
    if (!follow) return
    const x = (pos / sr) * pps
    if (x < scrollPx || x > scrollPx + viewW) onScrollTo(Math.max(0, x - viewW / 4))
  }, [follow, pos, sr, pps, scrollPx, viewW]) // eslint-disable-line react-hooks/exhaustive-deps
  const blocks = useMemo(
    () => section.tracks.flatMap((t, row) => (t.clips ?? []).map((c) => ({ start: c.start / sr, end: (c.start + c.length) / sr, row }))),
    [section.tracks, sr]
  )
  // Follow chrome lives on the arrange toolbar (A11Y-music-transport-shortcuts); overview keeps zoom only.
  return (
    <OverviewStrip
      blocks={blocks}
      rows={section.tracks.length}
      total={endSample / sr}
      scrollSec={scrollPx / pps}
      viewSec={viewW / pps}
      playheadSec={pos / sr}
      onScrollTo={(sec) => onScrollTo(sec * pps)}
      label="Whole arrangement overview"
      onZoom={onZoom}
    />
  )
}

type ArrArm = NonNullable<ReturnType<typeof stripArm>>

/** Labs + live rec status: arm title when the track is armed and waiting below the threshold (same wording as mixer-arm-reason). */
function waitingForSignalArmReason(labsOn: boolean, waitingForSignal: boolean | undefined): string | null {
  return labsOn === true && waitingForSignal === true ? 'Waiting for signal' : null
}

/** Record-arm state of an audio track from the live recorder status (null when the recorder is unavailable or the track is not audio). */
function arrangementArm(rec: ReturnType<typeof useRecStrips>, section: MusicSection, ti: number): ArrArm | null {
  const track = section.tracks[ti]
  if (track?.type !== 'audio') return null
  const ordinal = section.tracks.slice(0, ti).filter((x) => x.type === 'audio').length
  const arm = stripArm(ordinal, rec.available ? { available: true, deviceInputs: rec.status?.deviceInputs ?? 0, tracks: rec.status?.tracks ?? [] } : null)
  if (!arm) return null
  // 1.6.14 record-safe: refuse arming while the track lock is on (control plane; does not touch the RT thread).
  const safe = canArmRecordSafe({
    hasInput: arm.inputLabel !== null,
    deviceOpen: (rec.status?.deviceInputs ?? 0) > 0,
    recordSafe: track.recordSafe === true,
    inactive: track.inactive === true
  })
  if (!safe.ok) {
    return { ...arm, armed: false, enabled: false, reason: armSafeReasonLabel(safe.reason) }
  }
  const waitingReason = waitingForSignalArmReason(labsFlagEnabled(RECORD_SAFE_LABS_ID), rec.status?.tracks[ordinal]?.waitingForSignal)
  if (waitingReason) return { ...arm, reason: waitingReason }
  return arm
}

function ArmButton({ track, locked, arm, ordinal }: { track: MusicSection['tracks'][number]; locked: boolean; arm: ArrArm; ordinal: number }): React.JSX.Element {
  const name = track.name
  return (
    <Button kind="ghost" className={`arr-arm${arm.armed ? ' on' : ''}`} selected={!!arm.armed} tone="danger" data-testid="arr-arm" aria-label={`Record arm ${name}`} title={locked ? `${name} is locked. Unlock the strip to arm it.` : (arm.reason ?? (arm.enabled ? 'Record arm' : 'Cannot arm'))} disabled={!arm.enabled || locked} onClick={() => void window.api.audio.rec.track(ordinal, recTrackArmPayload(!arm.armed, track, labsFlagEnabled(RECORD_SAFE_LABS_ID)))}>
      R
    </Button>
  )
}


/** Samples in one beat at the first tempo of the section (120 BPM when it has none). */
const firstTempoSamplesPerBeat = (section: MusicSection, sr: number): number => Math.round((60 / (section.tempoMap?.[0]?.bpm ?? 120)) * sr)

/** The "Music" section header row; collapsed, it shows every clip of the section as a small summary block and accepts drops (which expand it). */
function MusicSectionRow({ musicSectionOpen, tracks, headerW, width, sr, pps, onContextMenu, onDragOverClosed, onToggle, onAltToggleGroups }: {
  musicSectionOpen: boolean; tracks: MusicSection['tracks']; headerW: number; width: number; sr: number; pps: number
  onContextMenu: (e: ReactMouseEvent) => void; onDragOverClosed: (e: Parameters<typeof arrangementDragOver>[0]) => void; onToggle: () => void; onAltToggleGroups: () => void
}): React.JSX.Element {
  return (
    <div
      className={`arr-row track-group-row${musicSectionOpen ? '' : ' is-collapsed'}`}
      data-testid="music-section-row"
      data-collapsed={musicSectionOpen ? 'false' : 'true'}
      style={{ height: 'auto' }}
      onContextMenu={onContextMenu}
      onDragOver={musicSectionOpen ? undefined : onDragOverClosed}
    >
      <div className="arr-head track-group-sticky" style={{ width: headerW }}>
        <TrackGroupHeader level="section" title="Music" count={tracks.length} expanded={musicSectionOpen} onToggle={onToggle} onAltToggleGroups={onAltToggleGroups} />
      </div>
      <div className="arr-lane track-group-lane-pad" style={{ width }} data-testid={musicSectionOpen ? undefined : 'music-section-summary'}>
        {!musicSectionOpen
          ? tracks.flatMap((t, ti) =>
              (t.clips ?? []).map((c) => (
                <div
                  key={c.id}
                  className="arr-clip track-group-summary-clip"
                  style={{ left: sampleToPx(c.start, sr, pps), width: Math.max(2, sampleToPx(c.length, sr, pps)), ['--clip-tint' as string]: t.color ?? `var(${trackSlotVar(ti)})` }}
                  title={t.name}
                />
              ))
            )
          : null}
      </div>
    </div>
  )
}

/** The loop range and the punch range on the ruler, each with its in / out flags (only a valid range is drawn). */
function RulerRangeOverlays({ loop, punch, m, sr, pps }: { loop: ReturnType<typeof useMusicLoop>; punch: MusicSection['punch']; m: Parameters<typeof barBeatLabel>[1] | null; sr: number; pps: number }): React.JSX.Element {
  const showLoop = loop.start !== null && loop.end !== null && loop.end > loop.start
  const showPunch = !!punch && punch.end > punch.start
  return (
    <>
      {showLoop && <LoopRange testId="arr-loop" enabled={loop.enabled} left={sampleToPx(loop.start!, sr, pps)} width={sampleToPx(loop.end! - loop.start!, sr, pps)} label={m ? `Loop ${barBeatLabel(loop.start!, m)}–${barBeatLabel(loop.end!, m)}` : 'Loop'} />}
      {showLoop && <InOutFlag kind="in" testId="arr-flag-in" left={sampleToPx(loop.start!, sr, pps)} />}
      {showLoop && <InOutFlag kind="out" testId="arr-flag-out" left={sampleToPx(loop.end!, sr, pps)} />}
      {showPunch && punch && (
        <LoopRange
          testId="arr-punch"
          enabled={punch.enabled}
          left={sampleToPx(punch.start, sr, pps)}
          width={sampleToPx(punch.end - punch.start, sr, pps)}
          label={m ? `Punch ${barBeatLabel(punch.start, m)}–${barBeatLabel(punch.end, m)}` : 'Punch'}
        />
      )}
      {showPunch && punch && <InOutFlag kind="in" testId="arr-punch-flag-in" left={sampleToPx(punch.start, sr, pps)} />}
      {showPunch && punch && <InOutFlag kind="out" testId="arr-punch-flag-out" left={sampleToPx(punch.end, sr, pps)} />}
    </>
  )
}

function isAxisLinked(axis: { active: boolean; pps: number | null }): boolean {
  return axis.active && axis.pps !== null
}

/** Visible (expanded) lanes in on-screen order → `section.tracks` index and lane height. */
function computeVisualLanes(
  sectionOpen: boolean,
  groups: ReturnType<typeof groupMusicTracks>,
  groupsView: Parameters<typeof isCollapsed>[0],
  trackIndexById: Map<string, number>,
  laneHs: number[],
  automation: MusicSection['automation']
): { ti: number; h: number }[] {
  const out: { ti: number; h: number }[] = []
  if (!sectionOpen) return out
  for (const g of groups) {
    if (isCollapsed(groupsView, musicGroupKey(g.id))) continue
    for (const t of g.tracks) {
      const ti = trackIndexById.get(t.id)
      if (ti === undefined) continue
      out.push({ ti, h: laneHs[ti] + curvesForTrack(automation, t.id).length * AUTO_H })
    }
  }
  return out
}

/** Zoom (pixels per second): the shared Combined axis when linked to the video timeline, else this view's own. */
function useArrangementPps(linked: boolean, axisPps: number | null | undefined): { pps: number; setPps: (v: number) => void } {
  const [ppsLocal, setPpsLocal] = useState(DEFAULT_PPS)
  const pps = linked ? (axisPps as number) : ppsLocal
  const setPps = (v: number): void => (linked ? patchCombinedAxis({ zoom: v }) : setPpsLocal(v))
  return { pps, setPps }
}

export function Arrangement({ section }: { section: MusicSection }): React.JSX.Element {
  const rec = useRecStrips()
  const installedPlugins = useInstalledPlugins()
  // DAW-CARRY-5b: in its own window record arm and file drops (editor-only audio IPC) are not offered; edits go as music intents.
  const inView = projectStore.isViewWindow()
  const sr = section.sampleRate
  const filePath = projectStore.useProjectState().filePath
  const heights = useTrackHeights(filePath)
  const groupsView = useTrackGroups(filePath)
  const ids = section.tracks.map((t) => t.id)
  const laneHs = section.tracks.map((t) => heightOf(heights, t.id))
  const editHeights = (next: TrackHeights): void => putHeights(filePath, next)
  const editGroups = (next: typeof groupsView): void => putTrackGroups(filePath, next)
  const trackGroups = useMemo(() => groupMusicTracks(section.tracks), [section.tracks])
  const modOverlays = useMemo(() => modulationOverlays(section), [section])
  const musicSectionOpen = !isCollapsed(groupsView, sectionKey('music'))
  const trackIndexById = useMemo(() => new Map(section.tracks.map((t, i) => [t.id, i])), [section.tracks])
  /** Visible (expanded) lanes in on-screen order → `section.tracks` index, for vertical clip moves. */
  const visualLanes = useMemo(() => computeVisualLanes(musicSectionOpen, trackGroups, groupsView, trackIndexById, laneHs, section.automation), [musicSectionOpen, trackGroups, groupsView, trackIndexById, laneHs, section.automation])
  const visualLaneHs = useMemo(() => visualLanes.map((l) => l.h), [visualLanes])
  const visualToTrack = useMemo(() => visualLanes.map((l) => l.ti), [visualLanes])
  const resizeDrag = useRef<{ id: string; y: number; h: number } | null>(null)
  useEffect(() => {
    const pruned = pruneHeights(heights, ids)
    if (pruned !== heights) putHeights(filePath, pruned)
  }, [ids.join('|')]) // eslint-disable-line react-hooks/exhaustive-deps
  // Combined Studio: zoom, scroll and label width come from the video timeline above (shared time axis).
  const axis = useCombinedAxis()
  const linked = isAxisLinked(axis)
  useEffect(() => setLinkSampleRate(sr), [sr])
  const tvLabelW = useTimelineView().labelW
  const HEADER_W = linked ? combinedLabelW(tvLabelW) : HEADER_W_DEFAULT
  const { pps, setPps } = useArrangementPps(linked, axis.pps)
  useEffect(() => { publishArrangementPps(pps) }, [pps])
  const [scrollPx, setScrollPx] = useState(0)
  const [viewW, setViewW] = useState(900)
  const [mode, setMode] = useState<'bars' | 'seconds'>('bars')
  const [grid, setGrid] = useState<SnapGrid>('beat')
  const editMode = useSyncExternalStore(subscribeEditMode, getEditMode)
  const effectiveGrid = snapGridForEditMode(editMode, grid)
  const [spotClipId, setSpotClipId] = useState<string | null>(null)
  const [fitClipId, setFitClipId] = useState<string | null>(null)
  const [quantizeClipId, setQuantizeClipId] = useState<string | null>(null)
  const { clips: selected, track: selectedTrack } = useMusicSelection()
  const setSelected = setSelectedClips
  // Selecting a track or clip in a collapsed group expands it (and the Music section).
  useEffect(() => {
    const t = selectedTrack ? section.tracks.find((x) => x.id === selectedTrack) : null
    if (!t) return
    const next = expandForTrack(getTrackGroups(filePath), t.type)
    if (next !== getTrackGroups(filePath)) putTrackGroups(filePath, next)
  }, [selectedTrack, section.tracks, filePath])
  useEffect(() => {
    if (!selected.length) return
    for (const t of section.tracks) {
      if ((t.clips ?? []).some((c) => selected.includes(c.id))) {
        const next = expandForTrack(getTrackGroups(filePath), t.type)
        putTrackGroups(filePath, next)
        return
      }
    }
    for (const mc of section.midi?.clips ?? []) {
      if (!selected.includes(mc.id)) continue
      const t = section.tracks.find((x) => x.id === mc.trackId)
      if (t) putTrackGroups(filePath, expandForTrack(getTrackGroups(filePath), t.type))
      return
    }
  }, [selected.join('|'), section.tracks, section.midi, filePath]) // eslint-disable-line react-hooks/exhaustive-deps
  const [preview, setPreview] = useState<Preview | null>(null)
  const previewRef = useRef<Preview | null>(null)
  const [over, setOver] = useState(false)
  const [note, setNote] = useState('')
  /** Right-click Add track ▸ (owner FIX-add-track-via-right-click); insert below afterTrackId when set. */
  const [addTrackMenu, setAddTrackMenu] = useState<{ x: number; y: number; afterTrackId?: string | null } | null>(null)
  /** Labs clip context menu (strip silence / crossfade; window coords). */
  const [clipMenu, setClipMenu] = useState<{ x: number; y: number; clipId: string } | null>(null)
  /** Open strip-silence dialog inputs (null = closed). */
  const [stripInputs, setStripInputs] = useState<readonly ClipPeaksInput[] | null>(null)
  /** Labs crossfade editor pair (null = closed). */
  const [crossfadePair, setCrossfadePair] = useState<CrossfadePairInput | null>(null)
  /** Labs track import dialog (null = closed). */
  const [trackImport, setTrackImport] = useState<{
    bundle: TrackTransferBundle
    sourceWarnings: readonly string[]
  } | null>(null)
  /** Survives Arrangement re-renders so harness can read Apply results after the project updates. */
  const crossfadeHookBag = useRef<{
    lastAudition: { shape: string; windowSamples: number } | null
    lastApply: {
      ok: boolean
      refused: string | null
      clips: Array<{
        id: string
        fadeIn: number
        fadeOut: number
        fadeInShape?: string
        fadeOutShape?: string
      }>
    } | null
  }>({ lastAudition: null, lastApply: null })
  /** Harness: last Clip Gain Lane envelope command (one undo) + live clip env from the project store. */
  const clipGainHookBag = useRef<{
    last: { ok: boolean; refused: string | null; points: number | null } | null
  }>({ last: null })
  const [overviewOn, setOverviewOn] = useState(readArrangementOverviewPref)
  const [followPlayhead, setFollowPlayhead] = useState(readFollowPlayheadPref)
  const setFollowPlayheadPersist = (on: boolean): void => {
    setFollowPlayhead(on)
    persistFollowPlayheadPref(on)
  }
  const openAddTrackContext = (e: ReactMouseEvent, afterTrackId?: string | null): void => {
    if (inView) return
    e.preventDefault()
    e.stopPropagation()
    setAddTrackMenu({ x: e.clientX, y: e.clientY, afterTrackId })
  }
  const openStripSilence = (clipIds?: readonly string[]): void => {
    if (!labsFlagEnabled(STRIP_SILENCE_LABS_ID)) {
      setStripInputs(null)
      return
    }
    const ids = clipIds?.length ? clipIds : selected
    void loadStripSilenceInputs(section, ids).then((inputs) => setStripInputs(inputs))
  }
  const openCrossfadeEditor = (clipIds?: readonly string[]): void => {
    if (!labsFlagEnabled(CROSSFADE_EDITOR_LABS_ID)) {
      setCrossfadePair(null)
      return
    }
    const ids = clipIds && clipIds.length === 2 ? clipIds : selected
    if (ids.length !== 2) {
      setNote('Select two abutting or overlapping audio clips')
      setCrossfadePair(null)
      return
    }
    const pair = resolveCrossfadePair(section, ids[0]!, ids[1]!)
    if (!pair) {
      setNote('Select two audio clips on the same track that overlap or abut')
      setCrossfadePair(null)
      return
    }
    setCrossfadePair(pair)
  }
  const openTrackImport = (): void => {
    if (!labsFlagEnabled(TRACK_TRANSFER_LABS_ID)) {
      setTrackImport(null)
      return
    }
    void readSourceProjectMusicIpc().then((r) => {
      if (!r.ok) {
        if (r.cancelled) return
        setNote(r.reason)
        return
      }
      const ex = bundleFromSourceSection(r.section)
      if (!ex.ok) {
        setNote(ex.reason)
        return
      }
      setTrackImport({ bundle: ex.bundle, sourceWarnings: ex.warnings })
    })
  }
  const openTrackImportWithBundle = (
    bundle: TrackTransferBundle,
    sourceWarnings: readonly string[] = []
  ): void => {
    if (!labsFlagEnabled(TRACK_TRANSFER_LABS_ID)) {
      setTrackImport(null)
      return
    }
    setTrackImport({ bundle, sourceWarnings })
  }
  const exportSelectedTracks = (): void => {
    if (!labsFlagEnabled(TRACK_TRANSFER_LABS_ID)) {
      setNote('Turn on Track import/export in Settings → Labs')
      return
    }
    const ids: string[] = []
    if (selectedTrack) ids.push(selectedTrack)
    else {
      const hit = new Set<string>()
      for (const t of section.tracks) {
        if ((t.clips ?? []).some((c) => selected.includes(c.id))) hit.add(t.id)
      }
      for (const mc of section.midi?.clips ?? []) {
        if (selected.includes(mc.id)) hit.add(mc.trackId)
      }
      ids.push(...hit)
    }
    if (!ids.length) {
      setNote('Select a track (or clips on a track) to export')
      return
    }
    void exportSelectedTracksPackage(section, ids).then((r) => {
      if (!r.ok) {
        if (r.cancelled) return
        setNote(r.reason)
        return
      }
      setNote(`Exported ${ids.length} track${ids.length === 1 ? '' : 's'} to ${r.file}`)
    })
  }
  const trackTransferHookBag = useRef<{
    lastApply: { ok: boolean; refused: string | null; tracks: number } | null
  }>({ lastApply: null })
  const applyTrackImport: TrackImportDialogProps['onApply'] = (command, mediaCopy) => {
    void prepareImportApply(command, mediaCopy).then((prep) => {
      if (!prep.ok) {
        trackTransferHookBag.current.lastApply = { ok: false, refused: prep.reason, tracks: -1 }
        setNote(prep.reason)
        return
      }
      const err = musicCommand(prep.command)
      const tracks = (projectStore.getState().project.music as MusicSection | undefined)?.tracks?.length ?? -1
      trackTransferHookBag.current.lastApply = { ok: !err, refused: err, tracks }
      if (err) setNote(err)
    })
  }
  const labsClipMenuOn = (): boolean =>
    labsFlagEnabled(STRIP_SILENCE_LABS_ID) || labsFlagEnabled(CROSSFADE_EDITOR_LABS_ID)
  const addTrackMenuItems = useMemo((): MenuItem[] => {
    if (!addTrackMenu) return []
    const after = addTrackMenu.afterTrackId
    const items: MenuItem[] = [
      {
        label: 'Add track',
        items: DAW_ADD_TRACK_CHOICES.map((c) => ({
          label: c.label,
          title: c.title,
          onSelect: () => {
            // Context menu keeps insert-below; registry commands append (toolbar / empty state / Ctrl K).
            const why = runDawAddTrack(section, c.id, { afterTrackId: after })
            if (why) setNote(why)
          }
        }))
      }
    ]
    // Right-click on a track: Delete that track (confirm when it has clips).
    if (after) {
      const t = section.tracks.find((x) => x.id === after)
      if (t) {
        items.push({
          label: 'Delete track',
          title: `Remove “${t.name}” from the arrangement (Undo brings it back)`,
          onSelect: () => {
            const why = requestRemoveTrack(section, t.id)
            if (why) setNote(why)
          }
        })
      }
    }
    return items
  }, [addTrackMenu, section])
  const clipMenuItems = useMemo((): MenuItem[] => {
    if (!clipMenu) return []
    const items: MenuItem[] = []
    const menuClip = section.tracks.flatMap((t) => t.clips ?? []).find((c) => c.id === clipMenu.clipId)
    if (menuClip?.media.kind === 'music') {
      // R14 Fit to length: disabled with the reason when the clip cannot be fitted.
      const fit = fitClipTarget(projectStore.getState().project, menuClip.id)
      items.push({
        label: 'Fit to length…',
        disabled: 'reason' in fit,
        title: 'reason' in fit ? fit.reason : 'Shorten or lengthen this clip by cutting or repeating whole phrases',
        onSelect: () => {
          setSelected([menuClip.id])
          setFitClipId(menuClip.id)
        }
      })
    }
    if (menuClip?.media.kind === 'music') {
      // AU-quantize (MX-14): distinct from MIDI "Transform notes".
      const why = audioQuantizeRefusal(section, menuClip.id)
      items.push({
        label: 'Audio quantize…',
        disabled: why !== null,
        title: why ?? 'Align this clip’s hits to the beat grid (slices with crossfades; one undo step)',
        onSelect: () => {
          setSelected([menuClip.id])
          setQuantizeClipId(menuClip.id)
        }
      })
    }
    if (labsFlagEnabled(STRIP_SILENCE_LABS_ID)) {
      items.push({
        label: 'Strip silence…',
        title: 'Split this clip (and other selected audio clips) at silent regions',
        onSelect: () => {
          const ids = selected.includes(clipMenu.clipId) ? selected : [clipMenu.clipId]
          if (!selected.includes(clipMenu.clipId)) setSelected([clipMenu.clipId])
          openStripSilence(ids)
        }
      })
    }
    if (labsFlagEnabled(CROSSFADE_EDITOR_LABS_ID)) {
      const ids =
        selected.includes(clipMenu.clipId) && selected.length === 2
          ? selected
          : selected.length === 2
            ? selected
            : null
      const pair = ids ? resolveCrossfadePair(section, ids[0]!, ids[1]!) : null
      if (pair) {
        items.push({
          label: 'Crossfade…',
          title: 'Edit the crossfade between the two selected audio clips',
          onSelect: () => {
            setSelected([pair.outClip.id, pair.inClip.id])
            openCrossfadeEditor([pair.outClip.id, pair.inClip.id])
          }
        })
      }
    }
    return items
  }, [clipMenu, selected, section]) // eslint-disable-line react-hooks/exhaustive-deps
  // Registered once per inView change; the handlers call the latest closures through the ref. Re-registering on every render
  // notified binding subscribers on every Arrangement render and, with App subscribed, looped into React issue 185.
  const arrangeCommandRuns = useRef<Record<string, () => void>>({})
  arrangeCommandRuns.current = {
    [STRIP_SILENCE_LABS_ID]: () => openStripSilence(),
    [CROSSFADE_EDITOR_LABS_ID]: () => openCrossfadeEditor(),
    [TRACK_TRANSFER_LABS_ID]: () => openTrackImport(),
    'labs.trackTransferExport': () => exportSelectedTracks(),
    'music.editModeGrid': () => setEditMode('grid'),
    'music.editModeSlip': () => setEditMode('slip'),
    'music.editModeShuffle': () => setEditMode('shuffle'),
    'music.editModeSpot': () => setEditMode('spot'),
    'music.spotClip': () => {
      const id = musicSelection().clips[0]
      if (!id) {
        setNote('Select one audio clip to spot.')
        return
      }
      setSpotClipId(id)
    },
    'music.fitToLength': () => {
      const id = musicSelection().clips[0]
      if (!id) {
        setNote('Select one audio clip to fit to length.')
        return
      }
      setFitClipId(id)
    },
    'music.audioQuantize': () => {
      const id = musicSelection().clips[0]
      if (!id) {
        setNote('Select one audio clip to quantize.')
        return
      }
      setQuantizeClipId(id)
    }
  }
  useEffect(() => {
    if (inView) return
    return registerCommands(
      Object.fromEntries(Object.keys(arrangeCommandRuns.current).map((id) => [id, { run: () => arrangeCommandRuns.current[id]?.() }]))
    )
  }, [inView])
  useEffect(() => {
    const w = window as unknown as {
      __mmStripSilence?: unknown
      __mmCrossfadeEditor?: unknown
      __mmTrackTransfer?: unknown
      __mmClipGainLane?: unknown
      __mmEditMode?: unknown
    }
    w.__mmStripSilence = {
      open: () => openStripSilence(),
      openWithInputs: (inputs: readonly ClipPeaksInput[]) => {
        if (!labsFlagEnabled(STRIP_SILENCE_LABS_ID)) {
          setStripInputs(null)
          return
        }
        setStripInputs(inputs)
      },
      close: () => setStripInputs(null),
      labsOn: () => labsFlagEnabled(STRIP_SILENCE_LABS_ID)
    }
    const bag = crossfadeHookBag.current
    w.__mmCrossfadeEditor = {
      open: () => openCrossfadeEditor(),
      openWithPair: (pair: CrossfadePairInput) => {
        if (!labsFlagEnabled(CROSSFADE_EDITOR_LABS_ID)) {
          setCrossfadePair(null)
          return
        }
        setCrossfadePair(pair)
      },
      close: () => setCrossfadePair(null),
      labsOn: () => labsFlagEnabled(CROSSFADE_EDITOR_LABS_ID),
      get lastAudition() {
        return bag.lastAudition
      },
      set lastAudition(v: typeof bag.lastAudition) {
        bag.lastAudition = v
      },
      get lastApply() {
        return bag.lastApply
      },
      set lastApply(v: typeof bag.lastApply) {
        bag.lastApply = v
      }
    }
    const ttBag = trackTransferHookBag.current
    w.__mmTrackTransfer = {
      open: () => openTrackImport(),
      openWithBundle: (bundle: TrackTransferBundle, sourceWarnings: readonly string[] = []) =>
        openTrackImportWithBundle(bundle, sourceWarnings),
      close: () => setTrackImport(null),
      exportSelected: () => exportSelectedTracks(),
      labsOn: () => labsFlagEnabled(TRACK_TRANSFER_LABS_ID),
      get lastApply() {
        return ttBag.lastApply
      }
    }
    const cgBag = clipGainHookBag.current
    w.__mmClipGainLane = {
      labsOn: () => labsFlagEnabled(CLIP_GAIN_LANE_LABS_ID),
      clipEnv: (id: string) => {
        const music = projectStore.getState().project.music as MusicSection | undefined
        const clip = (music?.tracks ?? []).flatMap((t) => t.clips ?? []).find((c) => c.id === id)
        return clip && Array.isArray(clip.gainEnv) ? clip.gainEnv : null
      },
      get last() {
        return cgBag.last
      },
      set last(v: typeof cgBag.last) {
        cgBag.last = v
      }
    }
    w.__mmEditMode = {
      get: () => getEditMode(),
      set: (m: string) => setEditMode(m as 'grid' | 'slip' | 'shuffle' | 'spot'),
      openSpot: (id?: string) => {
        const clipId = id ?? musicSelection().clips[0]
        if (clipId) setSpotClipId(clipId)
      },
      spotOpen: () => !!spotClipId
    }
    return () => {
      delete w.__mmStripSilence
      delete w.__mmCrossfadeEditor
      delete w.__mmTrackTransfer
      delete w.__mmClipGainLane
      delete w.__mmEditMode
    }
  })
  const loop = useMusicLoop()
  const scroller = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)
  const loopDrag = useRef<{ anchor: number } | null>(null)

  const map = useMemo(() => {
    try {
      return new TempoMap({ tempo: section.tempoMap, sig: section.timeSigMap }, sr)
    } catch {
      return null
    }
  }, [section.tempoMap, section.timeSigMap, sr])
  const sources = useMemo(() => new Map((section.sources ?? []).map((s) => [s.id, s])), [section.sources])
  const snap = (sample: number): number => (map ? snapSample(sample, effectiveGrid, map) : Math.max(0, Math.round(sample)))

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const measure = (): void => setViewW(Math.max(100, el.clientWidth - HEADER_W))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [HEADER_W])

  // Follow a scroll made on the video timeline.
  useEffect(() => {
    const el = scroller.current
    if (linked && el && Math.abs(el.scrollLeft - axis.scrollX) > 1) el.scrollLeft = axis.scrollX
  }, [linked, axis.scrollX])

  // Ctrl+wheel zooms around the pointer (non-passive so the page does not zoom).
  const zoomRef = useRef({ pps, scrollPx, setPps, HEADER_W })
  zoomRef.current = { pps, scrollPx, setPps, HEADER_W }
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const box = el.getBoundingClientRect()
      const z = zoomAround(zoomRef.current.pps, zoomRef.current.scrollPx, e.clientX - box.left - zoomRef.current.HEADER_W, e.deltaY < 0 ? 1.25 : 0.8)
      zoomRef.current.setPps(z.pps)
      requestAnimationFrame(() => {
        el.scrollLeft = z.scrollPx
      })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])
  const zoomBy = (factor: number): void => {
    const el = scroller.current
    const z = zoomAround(pps, scrollPx, viewW / 2, factor)
    setPps(z.pps)
    if (el) requestAnimationFrame(() => (el.scrollLeft = z.scrollPx))
  }

  const range = visibleRange(scrollPx, viewW, sr, pps)
  const endSample = Math.max(loop.end ?? 0, ...section.tracks.flatMap((t) => (t.clips ?? []).map((c) => c.start + c.length)))
  const width = contentWidthPx(endSample, sr, pps, viewW)
  const marks = useMemo(() => (map ? rulerMarks(mode, { start: range.start, end: range.end }, map, pps) : []), [map, mode, range.start, range.end, pps])
  const m = map ?? null

  const xToSample = (clientX: number): number => {
    const el = scroller.current
    if (!el) return 0
    const box = el.getBoundingClientRect()
    return pxToSample(clientX - box.left - HEADER_W + el.scrollLeft, sr, pps)
  }

  const rulerRef = useRef<HTMLDivElement>(null)
  const [hoverPx, setHoverPx] = useState<number | null>(null)
  const bpm = section.tempoMap?.[0]?.bpm ?? 120
  const scrub = usePlayheadScrub({
    trackRef: rulerRef,
    pps,
    duration: Math.max(1, endSample / sr),
    bpm,
    stepSeconds: 60 / bpm,
    onSeek: (t) => {
      const at = snap(Math.round(t * sr))
      void locateMusic(at)
      if (linked) musicSeekedLinked(at)
    },
    getTime: () => musicPlayhead() / sr
  })

  // ---- ruler: click-to-locate, Shift-drag sets the loop range; Alt-click places Labs beat markers
  const onRulerDown = (e: React.PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    if (e.altKey && !e.shiftKey && labsFlagEnabled(BEAT_MAPPING_LABS_ID)) {
      e.preventDefault()
      window.dispatchEvent(new CustomEvent(BEAT_MAP_PLACE_EVENT, { detail: { sample: snap(xToSample(e.clientX)) } }))
      return
    }
    if (!e.shiftKey) {
      scrub.onRulerPointerDown(e) // click jumps, drag scrubs (snaps to beats; Alt = free)
      return
    }
    capture(e)
    loopDrag.current = { anchor: snap(xToSample(e.clientX)) }
  }
  const onRulerMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    setHoverPx(Math.max(0, e.clientX - e.currentTarget.getBoundingClientRect().left))
    const d = loopDrag.current
    if (!d) return
    const at = snap(xToSample(e.clientX))
    const lo = Math.min(d.anchor, at)
    const hi = Math.max(d.anchor, at)
    if (hi > lo) setMusicLoop({ start: lo, end: hi, enabled: true })
  }
  const onRulerUp = (): void => {
    // the engine hears the loop once, when the drag ends
    if (loopDrag.current) void commitMusicLoop(musicLoop())
    loopDrag.current = null
  }

  // ---- clips: select, move, trim (edit mode changes body-drag / commit path)
  const clipEdges = (skip: string): number[] => section.tracks.flatMap((t) => (t.clips ?? []).filter((c) => c.id !== skip).flatMap((c) => [c.start, c.start + c.length]))
  const onClipDown = (e: React.PointerEvent<HTMLDivElement>, c: MusicClip, trackIndex: number): void => {
    if (e.button !== 0) return
    e.stopPropagation()
    scroller.current?.parentElement?.focus()
    arrangementClipDownSelect(e, c, selected, setSelected)
    const box = e.currentTarget.getBoundingClientRect()
    const src = c.media.kind === 'music' ? sources.get(c.media.id) : undefined
    capture(e)
    let mode: DragMode | 'slip' = dragModeAt(e.clientX - box.left, box.width)
    if (mode === 'move' && getEditMode() === 'slip') mode = 'slip'
    drag.current = {
      id: c.id,
      mode,
      trackIndex,
      startX: e.clientX,
      origin: { start: c.start, length: c.length, sourceStart: c.sourceStart },
      edges: clipEdges(c.id),
      sourceSamples: src ? Math.round(src.duration * sr) : undefined,
      moved: false
    }
  }
  const onClipMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.startX
    if (!d.moved && Math.abs(dx) < 3 && d.mode !== 'move' && d.mode !== 'slip') return
    d.moved = true
    const delta = (dx / pps) * sr
    if (d.mode === 'slip') {
      const sourceStart = slipSourceByDelta(d.origin, delta, d.sourceSamples)
      const next = { id: d.id, trackIndex: d.trackIndex, start: d.origin.start, length: d.origin.length, sourceStart }
      previewRef.current = next
      setPreview(next)
      return
    }
    const lanes = e.currentTarget.closest('.arr-lanes')?.getBoundingClientRect()
    const vis = d.mode === 'move' && lanes && visualLaneHs.length ? laneAtHeights(e.clientY - lanes.top, visualLaneHs) : -1
    const lane = vis >= 0 ? (visualToTrack[vis] ?? d.trackIndex) : d.trackIndex
    const g = m
      ? dragClip(d.mode, d.origin, delta, {
          grid: effectiveGrid,
          map: m,
          sourceSamples: d.sourceSamples,
          edges: d.edges,
          radius: pxToSample(EDGE_PX, sr, pps)
        })
      : d.origin
    const next = { id: d.id, trackIndex: lane, ...g }
    previewRef.current = next // read on release, which can arrive before the next render
    setPreview(next)
  }
  const onClipUp = (): void => {
    const d = drag.current
    drag.current = null
    const p = previewRef.current
    previewRef.current = null
    setPreview(null)
    arrangementClipUp(d, p, section, setNote, {
      openSpot: getEditMode() === 'spot' ? (id) => setSpotClipId(id) : undefined
    })
  }

  // DAW-D14c: MIDI clips move on the tick grid (tempo independent: the clip start is stored in ticks); one undo step per drag.
  // DAW-D14d: vertical drag picks another compatible track; Alt-drag duplicates (the original stays).
  type MidiPreview = { id: string; startTick: number; trackIndex: number }
  const [midiPreview, setMidiPreview] = useState<MidiPreview | null>(null)
  const midiPreviewRef = useRef<MidiPreview | null>(null)
  const midiDrag = useRef<{ id: string; startX: number; startTick: number; trackIndex: number; copy: boolean; moved: boolean } | null>(null)
  const onMidiDown = (e: React.PointerEvent<HTMLDivElement>, mc: { id: string; startTick: number }, trackIndex: number): void => {
    if (e.button !== 0 || !m) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* no active pointer to capture */ }
    midiDrag.current = { id: mc.id, startX: e.clientX, startTick: mc.startTick, trackIndex, copy: e.altKey, moved: false }
  }
  const onMidiMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const d = midiDrag.current
    if (!d || !m) return
    const dx = e.clientX - d.startX
    if (!d.moved && Math.abs(dx) < 3) return
    d.moved = true
    d.copy = e.altKey
    const lanes = e.currentTarget.closest('.arr-lanes')?.getBoundingClientRect()
    const vis = lanes && visualLaneHs.length ? laneAtHeights(e.clientY - lanes.top, visualLaneHs) : -1
    const lane = vis >= 0 ? (visualToTrack[vis] ?? d.trackIndex) : d.trackIndex
    const sample = snap(m.ticksToSamples(d.startTick) + (dx / pps) * sr)
    const next = { id: d.id, startTick: Math.max(0, Math.round(m.samplesToTicks(sample))), trackIndex: lane }
    midiPreviewRef.current = next
    setMidiPreview(next)
  }
  const onMidiUp = (): void => {
    const d = midiDrag.current
    midiDrag.current = null
    const p = midiPreviewRef.current
    midiPreviewRef.current = null
    setMidiPreview(null)
    if (!d || !p || !d.moved || p.id !== d.id) return
    const changedTrack = p.trackIndex !== d.trackIndex
    if (!d.copy && p.startTick === d.startTick && !changedTrack) return
    const target = section.tracks[p.trackIndex]
    const trackPart = changedTrack && target ? { trackId: target.id } : {}
    const err = d.copy
      ? musicCommandWithAutomationFollow(section, { op: 'duplicateMidiClip', id: d.id, newId: crypto.randomUUID(), startTick: p.startTick, ...trackPart })
      : musicCommandWithAutomationFollow(section, { op: 'moveMidiClip', id: d.id, startTick: p.startTick, ...trackPart })
    if (err) setNote(err)
  }

  const onKeyDown = (e: React.KeyboardEvent): void => {
    arrangementKeyDown(e, { selected, section, heights, ids, editHeights, setNote, setSelected })
  }

  const onDrop = (e: React.DragEvent): void => {
    setOver(false)
    const pl = droppedItems(e.dataTransfer)
    const refs = pl?.kind === 'assets' ? audioRefsFromLoopOrLibraryIds(pl.ids) : Array.from(e.dataTransfer.files).map((f) => window.api.pathForFile(f)).filter(Boolean)
    if (!pl && !e.dataTransfer.files.length) return
    e.preventDefault()
    endDrag()
    void importAudioRefs(refs).then(setNote)
  }

  const showLoop = loop.start !== null && loop.end !== null && loop.end > loop.start
  const punch = section.punch
  const showPunch = !!punch && punch.end > punch.start
  // The toolbar controls: a row of their own in the Music Studio; in Combined they sit in the ruler's header corner so the
  // timeline has one toolbar (the video one) and one overview (the video OverviewStrip).
  const followToggle = (
    <Button
      kind="ghost"
      className="arr-follow"
      data-testid="arr-follow"
      selected={followPlayhead}
      title="Follow the playhead: keep it in view while playing"
      aria-label="Follow the playhead"
      onClick={() => setFollowPlayheadPersist(!followPlayhead)}
    >
      Follow
    </Button>
  )
  const toolbarControls = (
    <>
      {followToggle}
      <ArrangementToolbarControls heights={heights} ids={ids} editHeights={editHeights} mode={mode} setMode={setMode} grid={grid} setGrid={setGrid} pps={pps} zoomBy={zoomBy} />
    </>
  )
  // FIX-NOTES-timeline-review: "Notes lane" / "Badges" chips at the right end of the toolbar (Advanced or Notes panel open).
  const notesToggles = <NotesToggles noteCount={(section.timelineNotes ?? []).length} />
  // Combined: Height and Zoom dock in the mixer summary bar (CombinedV5); the ruler corner keeps them only until that bar exists.
  const [barSlot, setBarSlot] = useState<HTMLElement | null>(null)
  const [rulerSlot, setRulerSlot] = useState<HTMLElement | null>(null)
  useEffect(() => {
    if (!linked) return
    const el = document.querySelector<HTMLElement>('[data-testid="combined-bar-slot"]')
    if (el !== barSlot) setBarSlot(el)
    const rs = document.querySelector<HTMLElement>('[data-testid="combined-ruler-slot"]')
    if (rs !== rulerSlot) setRulerSlot(rs)
  })
  const barControls = (
    <div className="arr-corner-tools arr-bar-tools">
      <AddTrackButton section={section} compact />
      {toolbarControls}
      <div role="group" aria-label="Zoom">
        <span className="arr-height-label">Zoom</span>
        <Button kind="ghost" data-testid="arr-bar-zoom-out" aria-label="Zoom out" onClick={() => zoomBy(0.8)} disabled={pps <= clampPps(0)}>
          −
        </Button>
        <Button kind="ghost" data-testid="arr-bar-zoom-in" aria-label="Zoom in" onClick={() => zoomBy(1.25)}>
          +
        </Button>
      </div>
      {notesToggles}
    </div>
  )
  const overviewRow = (
    <ArrangementOverviewRow
      overviewOn={overviewOn}
      setOverviewOn={setOverviewOn}
      overview={
        <ArrangementOverview
          section={section}
          sr={sr}
          pps={pps}
          scrollPx={scrollPx}
          viewW={viewW}
          endSample={endSample}
          follow={followPlayhead}
          onScrollTo={(px) => {
            if (scroller.current) scroller.current.scrollLeft = Math.max(0, px)
          }}
          onZoom={(dir) => zoomBy(dir === 'in' ? 1.25 : 0.8)}
        />
      }
    />
  )
  // Combined: the SECTIONS row and bar ruler are the top of the ONE timeline (the video pane's ruler slot), scrolled with the lanes.
  const inSlot = linked && rulerSlot !== null
  const clipRow = (inner: React.ReactNode, innerW: number): React.JSX.Element => (
    <div className="combined-ruler-clip">
      <div style={{ width: innerW, transform: `translateX(${-scrollPx}px)`, height: '100%', position: 'relative' }}>{inner}</div>
    </div>
  )
  const sectionsInner = arrangementSectionsInner(section, sr, pps, width)
  const rulerInner = (
    <div className="arr-ruler" ref={rulerRef} data-testid="arr-ruler" role="slider" tabIndex={0} aria-label="Playhead position" aria-valuenow={0} onKeyDown={scrub.onKeyDown} onPointerDown={onRulerDown} onPointerMove={onRulerMove} onPointerLeave={() => setHoverPx(null)} onPointerUp={onRulerUp} style={{ width }}>
      {marks.map((k) => (
        <div key={k.sample} className={`arr-mark${k.major ? ' major' : ''}`} style={{ left: sampleToPx(k.sample, sr, pps) }}>
          {k.label && <span>{k.label}</span>}
        </div>
      ))}
      {(section.markers ?? []).map((mk, i) => (
        <MarkerPin key={mk.id} testId="arr-marker-pin" left={sampleToPx(mk.sample, sr, pps)} color={`var(${trackSlotVar(i)})`} />
      ))}
      <RulerRangeOverlays loop={loop} punch={punch} m={m} sr={sr} pps={pps} />
      {inSlot && hoverPx !== null && <span className="arr-hover-time" data-testid="arr-hover-time" style={{ left: hoverPx + 6 }}>{mmss(pxToSample(hoverPx, sr, pps) / sr)}</span>}
    </div>
  )
  const cornerLabel = arrangementCornerLabel(linked, barSlot, m, range.start, toolbarControls)
  const rulerRows = (
    <ArrangementRulerRows sectionsInner={sectionsInner} rulerInner={rulerInner} inSlot={inSlot} clipRow={clipRow} width={width} headerW={HEADER_W} cornerLabel={cornerLabel} />
  )
  return (
    <div className="arrangement" data-testid="arrangement" data-linked={linked ? 'true' : undefined} tabIndex={0} aria-label="Arrangement" onKeyDown={onKeyDown}>
      {linked && barSlot ? createPortal(barControls, barSlot) : null}
      {inSlot && rulerSlot ? createPortal(<div className="combined-ruler" data-testid="combined-ruler">{rulerRows}</div>, rulerSlot) : null}
      {linked ? null : (
        <div className="arr-toolbar">
          <h3 className="music-section-title">Tracks</h3>
          <AddTrackButton section={section} />
          {toolbarControls}
          {notesToggles}
        </div>
      )}
      {linked ? null : overviewRow}
      <div
        ref={scroller}
        className={`arr-scroll${over ? ' dropping' : ''}`}
        data-testid="music-lanes"
        onScroll={(e) => arrangementScrollerScroll(e.currentTarget.scrollLeft, linked, setScrollPx)}
        onDragOver={(e) => arrangementDragOver(e, inView, setOver)}
        onDragLeave={() => setOver(false)}
        onDrop={inView ? undefined : onDrop}
      >
        <div className="arr-plane" style={{ width: HEADER_W + width }}>
          {inSlot ? null : rulerRows}
          <div
            className="arr-lanes"
            data-testid="arrangement-lanes"
            onPointerMove={(e) => {
              const x = e.clientX - e.currentTarget.getBoundingClientRect().left - HEADER_W
              setHoverPx(x >= 0 ? x : null)
            }}
            onPointerLeave={() => setHoverPx(null)}
            onContextMenu={(e) => {
              // Empty track-list space (not a track/group row): append at end of section.
              if ((e.target as HTMLElement).closest('[data-testid="music-lane"], [data-testid="music-group-row"], [data-testid="music-section-row"]')) return
              openAddTrackContext(e, null)
            }}
          >
            {/* NOTES-timeline: thin NOTES lane (point / region notes; click jumps). Hidden by default until the song has notes. */}
            <NotesLane section={section} sr={sr} pps={pps} width={width} headerW={HEADER_W} onJump={(at) => { void locateMusic(at); if (linked) musicSeekedLinked(at) }} />
            <MusicSectionRow
              musicSectionOpen={musicSectionOpen}
              tracks={section.tracks}
              headerW={HEADER_W}
              width={width}
              sr={sr}
              pps={pps}
              onContextMenu={(e) => openAddTrackContext(e, null)}
              onDragOverClosed={(e) => {
                arrangementDragOver(e, inView, setOver)
                editGroups({ collapsed: groupsView.collapsed.filter((k) => k !== sectionKey('music')) })
              }}
              onToggle={() => editGroups(toggleCollapsed(groupsView, sectionKey('music')))}
              onAltToggleGroups={() => editGroups(toggleSectionGroups(groupsView, 'music', trackGroups.map((g) => g.id)))}
            />
            {!musicSectionOpen ? null : section.tracks.length === 0 ? (
              <div
                className="arr-add-track-hint"
                data-testid="arr-add-track-hint"
                onContextMenu={(e) => openAddTrackContext(e, null)}
              >
                <EmptyAddTrackPrimaries />
                <span className="arr-hint">or right-click for more track types</span>
              </div>
            ) : (
              trackGroups.map((grp) => {
                const groupOpen = !isCollapsed(groupsView, musicGroupKey(grp.id))
                return (
                  <Fragment key={grp.id}>
                    {/* The only purpose group repeats the section header (same count): no second header row while it is open. */}
                    {trackGroups.length === 1 && groupOpen ? null : (
                    <div
                      className={`arr-row track-group-row${groupOpen ? '' : ' is-collapsed'}`}
                      data-testid="music-group-row"
                      data-group={grp.id}
                      data-collapsed={groupOpen ? 'false' : 'true'}
                      style={{ height: 'auto' }}
                      onContextMenu={(e) => openAddTrackContext(e, grp.tracks[grp.tracks.length - 1]?.id ?? null)}
                      onDragOver={
                        groupOpen
                          ? undefined
                          : (e) => {
                              arrangementDragOver(e, inView, setOver)
                              editGroups(expandForTrack(groupsView, grp.tracks[0]?.type ?? 'other'))
                            }
                      }
                    >
                      <div className="arr-head track-group-sticky" style={{ width: HEADER_W }}>
                        <TrackGroupHeader
                          level="group"
                          title={grp.label}
                          count={grp.tracks.length}
                          expanded={groupOpen}
                          onToggle={() => editGroups(toggleCollapsed(groupsView, musicGroupKey(grp.id as MusicGroupId)))}
                        />
                      </div>
                      <div className="arr-lane track-group-lane-pad" style={{ width }} data-testid={groupOpen ? undefined : 'music-group-summary'}>
                        {!groupOpen
                          ? grp.tracks.flatMap((t) => {
                              const ti = trackIndexById.get(t.id) ?? 0
                              return (t.clips ?? []).map((c) => (
                                <div
                                  key={c.id}
                                  className="arr-clip track-group-summary-clip"
                                  style={{ left: sampleToPx(c.start, sr, pps), width: Math.max(2, sampleToPx(c.length, sr, pps)), ['--clip-tint' as string]: t.color ?? `var(${trackSlotVar(ti)})` }}
                                  title={t.name}
                                />
                              ))
                            })
                          : null}
                      </div>
                    </div>
                    )}
                    {!groupOpen ? null : (
                      grp.tracks.map((t) => {
                        const ti = trackIndexById.get(t.id) ?? 0
                        return (
              <Fragment key={t.id}>
              <div
                className="arr-row music-lane"
                data-testid="music-lane"
                style={{ height: laneHs[ti] }}
                data-height={laneHs[ti]}
                data-compact={isCompact(laneHs[ti])}
                onContextMenu={(e) => openAddTrackContext(e, t.id)}
              >
                <div className="arr-head" style={{ width: HEADER_W }} data-testid="arr-header" data-inactive={t.inactive === true ? 'true' : undefined}>
                  <Button kind="ghost" className={`arr-track-name${selectedTrack === t.id ? ' selected' : ''}`} selected={selectedTrack === t.id} data-testid="arr-track-select" style={{ borderLeft: `${TRACK_BAND_W}px solid ${t.color ?? `var(${trackSlotVar(ti)})`}` }} title={`${t.name} (select to inspect)`} onClick={() => setSelectedTrack(selectedTrack === t.id ? null : t.id)}>
                    {trackIconGlyph(t.icon) ? `${trackIconGlyph(t.icon)} ` : ''}{t.name}<span className="arr-track-type" data-testid="arr-track-type">{t.type}</span>
                  </Button>
                  {/* NOTES-track-v2: open-note badge (hidden at 0 or when badges are off); opens the shared track note popover */}
                  <TrackNotesButton track={t} surface="header" />
                  {/* DAW-E7d: the strip's automation mode, same state as the mixer strip button (on the name row: the control row is full) */}
                  {t.type !== 'folder' ? <AutomationModeButton target={t.id} name={t.name} testId="arr-automation-mode" /> : null}
                  <TrackInstrumentButton track={t} section={section} testId="arr-track-instrument" />
                  {t.type === 'audio' && <><Button kind="ghost" className="mu-toggle t-mute" selected={!!t.mute} tone="warn" data-testid="arr-mute" aria-label={`Mute ${t.name}`} title="Mute" onClick={() => musicCommand({ op: 'setTrack', id: t.id, mute: !t.mute })}>
                    M
                  </Button>
                  <Button kind="ghost" className="mu-toggle t-solo" selected={!!t.solo} tone="ok" data-testid="arr-solo" aria-label={`Solo ${t.name}`} title="Solo" onClick={() => musicCommand({ op: 'setTrack', id: t.id, solo: !t.solo })}>
                    S
                  </Button>
                  {!inView && arrangementArm(rec, section, ti) ? <ArmButton track={t} locked={t.locked === true} arm={arrangementArm(rec, section, ti)!} ordinal={section.tracks.slice(0, ti).filter((x) => x.type === 'audio').length} /> : null}</>}
                  <span className="arr-track-db" data-testid="arr-track-db" title={`${t.name} fader`}>{t.gainDb > 0 ? '+' : ''}{t.gainDb.toFixed(1)} dB</span>
                  <Button kind="ghost" data-testid="arr-track-height" aria-label={`Height of ${t.name}: ${laneHs[ti]} pixels. Click for the next size`} title="Track height (compact / normal / expanded)" onClick={() => editHeights(setTrackPreset(heights, t.id, nextPreset(laneHs[ti])))}>
                    ↕
                  </Button>
                  <div
                    className="arr-resize"
                    data-testid="arr-resize"
                    role="separator"
                    aria-orientation="horizontal"
                    aria-label={`Resize ${t.name}`}
                    aria-valuenow={laneHs[ti]}
                    title="Drag to resize this track"
                    onPointerDown={(e) => {
                      if (e.button !== 0) return
                      capture(e)
                      resizeDrag.current = { id: t.id, y: e.clientY, h: laneHs[ti] }
                    }}
                    onPointerMove={(e) => {
                      const d = resizeDrag.current
                      if (d) editHeights(setTrackHeight(getHeights(filePath), d.id, d.h + e.clientY - d.y))
                    }}
                    onPointerUp={() => (resizeDrag.current = null)}
                    onPointerCancel={() => (resizeDrag.current = null)}
                  />
                </div>
                <div className="arr-lane" style={{ width }} onPointerDown={() => setSelected([])}>
                  {t.type === 'audio' && (t.clips ?? []).length === 0 && (
                    <div className="arr-lane-empty" data-testid="arr-lane-empty" aria-hidden="true" />
                  )}
                  {linked && (section.markers?.length ?? 0) > 0 && (
                    <div className="arr-sec-tints" aria-hidden="true" data-testid="arr-sec-tints">
                      {[...section.markers].sort((a, b) => a.sample - b.sample).map((mk, i, all) => {
                        const left = sampleToPx(mk.sample, sr, pps)
                        const nextMk = all[i + 1]
                        const w = nextMk ? sampleToPx(nextMk.sample - mk.sample, sr, pps) : Math.max(24, width - left)
                        return <div key={mk.id} className="arr-sec-tint" style={{ left, width: w, ['--sec' as string]: `var(${trackSlotVar(i)})` }} />
                      })}
                    </div>
                  )}
                  {(t.clips ?? []).map((c) => {
                    const p = preview && preview.id === c.id ? preview : null
                    if (p && p.trackIndex !== ti) return null
                    const cg = p ?? c
                    if (!clipInRange(cg.start, cg.length, range, pxToSample(40, sr, pps)) && !p) return null
                    const src = c.media.kind === 'music' ? sources.get(c.media.id) : undefined
                    const clipLeft = sampleToPx(cg.start, sr, pps)
                    const clipW = Math.max(2, sampleToPx(cg.length, sr, pps))
                    return (
                      <Fragment key={c.id}>
                        <div
                          className={`music-clip arr-clip${selected.includes(c.id) ? ' selected' : ''}${p ? ' dragging' : ''}`}
                          data-testid="music-clip"
                          data-selected={selected.includes(c.id)}
                          data-start={cg.start}
                          data-length={cg.length}
                          style={{ left: clipLeft, width: clipW, ['--clip-tint' as string]: t.color ?? `var(${trackSlotVar(ti)})` }}
                          title={src?.name ?? 'Missing audio'}
                          onPointerDown={(e) => onClipDown(e, c, ti)}
                          onDoubleClick={() => window.dispatchEvent(new CustomEvent(OPEN_LOWER_EVENT, { detail: 'audio' }))}
                          onContextMenu={(e) => {
                            // Audio clips always have "Fit to length…"; the Labs entries add to it when their flags are on.
                            if (inView || (!labsClipMenuOn() && c.media.kind !== 'music')) return
                            e.preventDefault()
                            e.stopPropagation()
                            setAddTrackMenu(null)
                            setClipMenu({ x: e.clientX, y: e.clientY, clipId: c.id })
                          }}
                          onPointerMove={onClipMove}
                          onPointerUp={onClipUp}
                          onPointerCancel={() => {
                            drag.current = null
                            previewRef.current = null
                            setPreview(null)
                          }}
                        >
                          <span className="arr-clip-title">{src?.name ?? 'Missing audio'}</span>
                          <ClipWave clip={{ ...c, ...cg }} source={src ? { ref: src.ref, channels: src.channels, id: src.id } : undefined} sampleRate={sr} snap={snap} onEnvelope={p ? undefined : (pts) => setNote(musicCommand(clipEnvelopeCommand(c, pts)) ?? '')} />
                        </div>
                        {selected.includes(c.id) && !p ? (
                          <div
                            data-testid="clip-gain-lane-host"
                            style={{
                              position: 'absolute',
                              left: clipLeft,
                              width: clipW,
                              bottom: 0,
                              zIndex: 4,
                              boxSizing: 'border-box'
                            }}
                            onPointerDown={(e) => e.stopPropagation()}
                          >
                            <ClipGainLane
                              clip={c}
                              width={clipW}
                              height={40}
                              onEnvelopeCommand={(cmd) => {
                                const err = musicCommand(cmd)
                                const points =
                                  cmd.op === 'setClipEnvelope' ? (cmd.points ? cmd.points.length : 0) : null
                                clipGainHookBag.current.last = { ok: !err, refused: err, points }
                                if (err) setNote(err)
                              }}
                              snapSample={(local) => {
                                const snapped = snap(c.start + local)
                                return Math.max(0, Math.min(c.length, snapped - c.start))
                              }}
                            />
                          </div>
                        ) : null}
                      </Fragment>
                    )
                  })}
                  {map && (section.midi?.clips ?? []).filter((mc) => (midiPreview && midiPreview.id === mc.id && !midiDrag.current?.copy ? midiPreview.trackIndex === ti : mc.trackId === t.id)).map((mc) => {
                    const startTick = midiPreview && midiPreview.id === mc.id && !midiDrag.current?.copy ? midiPreview.startTick : mc.startTick
                    const x0 = sampleToPx(map.ticksToSamples(startTick), sr, pps)
                    const w = Math.max(2, sampleToPx(map.ticksToSamples(mc.startTick + mc.lengthTicks), sr, pps) - x0)
                    const h = Math.max(8, laneHs[ti] - 6)
                    const notes = mc.notes.map((n) => ({ start: n.tick, length: n.duration, pitch: n.pitch, velocity: n.velocity }))
                    return (
                      <div key={mc.id} className="music-clip arr-clip arr-midi-clip" data-testid="arr-midi-clip" data-start-tick={startTick} style={{ left: x0, width: w, ['--clip-tint' as string]: t.color ?? `var(${trackSlotVar(ti)})` }} title={`${t.name}: MIDI clip, ${mc.notes.length} notes`}
                        onPointerDown={(e) => onMidiDown(e, mc, ti)} onPointerMove={onMidiMove} onPointerUp={onMidiUp}
                        onPointerCancel={() => { midiDrag.current = null; midiPreviewRef.current = null; setMidiPreview(null) }}>
                        <span className="arr-clip-title">{t.name}</span>
                        <svg className="arr-midi-notes" width={w} height={h} aria-hidden="true">
                          {noteRects(notes, { from: 0, to: mc.lengthTicks }, w, h).map((r, i) => (
                            <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} opacity={0.4 + 0.6 * r.velocity} />
                          ))}
                        </svg>
                      </div>
                    )
                  })}
                  {selected.length === 1 && (t.clips ?? []).filter((c) => c.id === selected[0]).map((c) => {
                    const p = preview && preview.id === c.id ? preview : null
                    if (p && p.trackIndex !== ti) return null
                    const cg = p ?? c
                    const bubble = p && drag.current?.mode !== 'move' ? trimBubbleText(cg.length / sr, c.length / sr) : undefined
                    return (
                      <div key={`trim-${c.id}`} style={{ pointerEvents: 'none' }}>
                        <TrimHandle testId="arr-trim-start" side="start" left={sampleToPx(cg.start, sr, pps)} dragging={!!bubble && drag.current?.mode === 'trimStart'} bubble={bubble} />
                        <TrimHandle testId="arr-trim-end" side="end" left={sampleToPx(cg.start + cg.length, sr, pps)} dragging={!!bubble && drag.current?.mode === 'trimEnd'} bubble={bubble} />
                      </div>
                    )
                  })}
                </div>
              </div>
              {curvesForTrack(section.automation, t.id).map((c) => {
                const pl = pluginLaneState(section, c, installedPlugins ?? undefined)
                const laneLabel = isPluginAutomationProp(c.prop) ? pluginLaneLabel(c, pl.slot) : propLabel(c.prop)
                const mod = modOverlays.get(c.id)
                return (
                <div key={c.id} className="arr-row arr-auto-row" data-testid="arr-automation-lane" data-prop={c.prop} data-applied={pl.notice ? 'false' : 'true'} data-modulated={mod ? 'true' : undefined} style={{ height: AUTO_H }}>
                  <div className="arr-head arr-auto-head" style={{ width: HEADER_W, ['--auto-track' as string]: t.color ?? `var(${trackSlotVar(ti)})` }}>
                    <span
                      className="arr-auto-label"
                      data-testid="arr-auto-point-count"
                      title={`${t.name}: ${laneLabel} automation · ${c.points.length} point${c.points.length === 1 ? '' : 's'}. Double-click the lane to add a point; drag, box-select, right-click for easing, Delete removes.`}
                    >
                      {laneLabel}
                      <span className="muted small"> · {c.points.length}</span>
                    </span>
                    {pl.notice ? <AutomationLaneNotice notice={pl.notice} /> : null}
                    {mod ? <ModulationChip names={mod.names} /> : null}
                  </div>
                  <AutomationLane
                    overlay={mod ? <ModulationOverlayLine overlay={mod} sr={sr} pps={pps} width={width} height={AUTO_H} /> : undefined}
                    notice={pl.notice}
                    color={t.color ?? `var(${trackSlotVar(ti)})`}
                    stickyLeft={HEADER_W}
                    curve={c}
                    trackName={t.name}
                    sr={sr}
                    pps={pps}
                    width={width}
                    height={AUTO_H}
                    tempo={map}
                    onSeek={(at) => {
                      void locateMusic(at)
                      if (linked) musicSeekedLinked(at)
                    }}
                  />
                </div>
                )
              })}
              </Fragment>
                        )
                      })
                    )}
                  </Fragment>
                )
              })
            )}
            {musicSectionOpen ? (
              <AutomationVcaLanes section={section} headerW={HEADER_W} height={AUTO_H} sr={sr} pps={pps} width={width} tempo={map}
                onSeek={(at) => { void locateMusic(at); if (linked) musicSeekedLinked(at) }} />
            ) : null}
          </div>
          {/* the playhead spans the ruler and every lane; its position is the only thing that changes at 60 Hz */}
          {hoverPx !== null && <div style={{ position: 'absolute', top: 0, bottom: 0, left: HEADER_W, right: 0, pointerEvents: 'none' }}><HoverLine testId="arr-hover" left={hoverPx} />{!inSlot && <span className="arr-hover-time" data-testid="arr-hover-time" style={{ left: hoverPx + 6, top: 2 }}>{mmss(pxToSample(hoverPx, sr, pps) / sr)}</span>}</div>}
          {!linked && <Playhead sr={sr} pps={pps} scrub={scrub} headerW={HEADER_W} />}
        </div>
      </div>
      <TakeLanesPanel section={section} selectedTrack={selectedTrack} />
      {note && (
        <div className="music-lanes-note" role="status" data-testid="music-lanes-note">
          {note}
        </div>
      )}
      {addTrackMenu && (
        <ContextMenu
          x={addTrackMenu.x}
          y={addTrackMenu.y}
          onClose={() => setAddTrackMenu(null)}
          items={addTrackMenuItems}
        />
      )}
      {clipMenu && clipMenuItems.length > 0 && (
        <ContextMenu
          x={clipMenu.x}
          y={clipMenu.y}
          onClose={() => setClipMenu(null)}
          items={clipMenuItems}
        />
      )}
      {fitClipId ? <MusicClipFitDialog clipId={fitClipId} onClose={() => setFitClipId(null)} /> : null}
      {quantizeClipId ? <AudioQuantizeDialog clipId={quantizeClipId} onClose={() => setQuantizeClipId(null)} /> : null}
      {spotClipId ? (
        <ArrangementSpotDialog
          clipId={spotClipId}
          sampleRate={sr}
          samplesPerBeat={map ? firstTempoSamplesPerBeat(section, sr) : undefined}
          initialSample={musicPlayhead()}
          onClose={() => setSpotClipId(null)}
        />
      ) : null}
      {stripInputs !== null && (
        <StripSilenceDialog
          inputs={stripInputs}
          onClose={() => setStripInputs(null)}
          onApply={(cmd: MusicCommand) => {
            const err = musicCommand(cmd)
            if (err) setNote(err)
          }}
        />
      )}
      {crossfadePair !== null && (
        <CrossfadeEditor
          pair={crossfadePair}
          onClose={() => setCrossfadePair(null)}
          onApply={(cmd: MusicCommand) => {
            const err = musicCommand(cmd)
            const music = projectStore.getState().project.music as MusicSection | undefined
            const clips = (music?.tracks ?? []).flatMap((t) =>
              (t.clips ?? []).map((c) => ({
                id: c.id,
                fadeIn: c.fadeIn,
                fadeOut: c.fadeOut,
                ...(c.fadeInShape ? { fadeInShape: c.fadeInShape } : {}),
                ...(c.fadeOutShape ? { fadeOutShape: c.fadeOutShape } : {})
              }))
            )
            crossfadeHookBag.current.lastApply = { ok: !err, refused: err, clips }
            if (err) setNote(err)
          }}
          onAudition={(info) => {
            crossfadeHookBag.current.lastAudition = {
              shape: info.settings.shape,
              windowSamples: info.windowSamples
            }
            setNote(
              `Crossfade audition: ${info.settings.shape === 'equalPower' ? 'equal power' : 'equal gain'}, ${info.windowSamples} samples (curves only)`
            )
          }}
        />
      )}
      {trackImport !== null && (
        <TrackImportDialog
          dest={section}
          bundle={trackImport.bundle}
          sourceWarnings={trackImport.sourceWarnings}
          onClose={() => setTrackImport(null)}
          onApply={applyTrackImport}
        />
      )}
      <RemoveTrackDialog onRefused={setNote} />
    </div>
  )
}
