import type { MusicSection, MusicClip } from '../../../../shared/music/model'
import type { DragMode, ClipGeom } from '../../../../shared/music/arrangementView'
import { selectClip } from '../../../../shared/music/arrangementView'
import {
  clipTransientTimelineSamples,
  detectTransientsFromAnalysis,
  detectTransientsFromPeaks,
  getSourceTransients,
  setActiveSnapTransients,
  storeSourceTransients,
  SNAP_TO_TRANSIENTS_LABS_ID,
  transientCacheKey
} from '../../../../shared/music/transients'
import type { AnalysisData } from '../../../../shared/music/analysis'
import { readMusic } from '../../../../shared/music/model'
import { clipEditKeyAction, musicCommand, runClipEdit } from '../../store/musicEdits'
import { setSelectedClips } from '../../store/musicSelection'
import { patchCombinedAxis } from '../../store/combinedAxis'
import { getState } from '../../store/project'
import { musicSampleRate } from '../../store/clipStretch'
import { zoomHeights } from '../../../../shared/music/trackHeights'
import { labsFlagEnabled } from '../LabsSettingsSection'

/** Audio clips in the section that reference `mediaId` (music media only). */
export function arrangementClipsUsingMedia(section: MusicSection, mediaId: string): MusicClip[] {
  const out: MusicClip[] = []
  for (const t of section.tracks) {
    for (const c of t.clips ?? []) {
      if (c.media.kind === 'music' && c.media.id === mediaId) out.push(c)
    }
  }
  return out
}

/**
 * Detect + cache source transients from already-decoded waveform peaks (no IPC here).
 * Call from ClipWave / ArrangementLanes when peaks load so snap can use them.
 */
export function arrangementRememberSourcePeaks(
  mediaId: string,
  peaks: { blockFrames: number; data: Int16Array },
  clipsUsingMedia: readonly MusicClip[]
): void {
  if (!labsFlagEnabled(SNAP_TO_TRANSIENTS_LABS_ID)) return
  const key = transientCacheKey(mediaId, peaks.blockFrames)
  const alias = transientCacheKey(mediaId, 0)
  let detected = getSourceTransients(key)
  if (!detected) {
    detected = detectTransientsFromPeaks(peaks.data, peaks.blockFrames)
    storeSourceTransients(key, detected)
    storeSourceTransients(alias, detected)
  }
  const timeline = clipsUsingMedia.flatMap((c) => clipTransientTimelineSamples(c, detected!))
  if (timeline.length) setActiveSnapTransients(timeline)
}

/**
 * Refresh the active snap-to-transients list from selected audio clips.
 * Prefers analysis onsets when provided; otherwise uses the shared peak/analysis cache
 * (filled by arrangementRememberSourcePeaks or tests). No window.api — keep views IPC-free.
 * No-op when Labs `labs.snapToTransients` is off.
 */
export function arrangementPrimeSnapTransients(
  section: MusicSection,
  clipIds: readonly string[],
  _sampleRate: number,
  analysisByMediaId?: ReadonlyMap<string, Pick<AnalysisData, 'onsets'>>
): void {
  if (!labsFlagEnabled(SNAP_TO_TRANSIENTS_LABS_ID)) {
    setActiveSnapTransients([])
    return
  }
  const clips: MusicClip[] = []
  for (const t of section.tracks) {
    for (const c of t.clips ?? []) {
      if (clipIds.includes(c.id)) clips.push(c)
    }
  }
  if (!clips.length) {
    setActiveSnapTransients([])
    return
  }

  const timeline: number[] = []
  for (const c of clips) {
    if (c.media.kind !== 'music') continue
    const analysis = analysisByMediaId?.get(c.media.id)
    if (analysis) {
      const key = transientCacheKey(`analysis:${c.media.id}`, 0)
      let src = getSourceTransients(key)
      if (!src) {
        src = detectTransientsFromAnalysis(analysis)
        storeSourceTransients(key, src)
      }
      timeline.push(...clipTransientTimelineSamples(c, src))
      continue
    }
    const cached = getSourceTransients(transientCacheKey(c.media.id, 0))
    if (cached) timeline.push(...clipTransientTimelineSamples(c, cached))
  }
  setActiveSnapTransients(timeline)
}

export function arrangementClipUp(
  d: { id: string; mode: DragMode; trackIndex: number; origin: ClipGeom; moved: boolean } | null,
  p: { id: string; trackIndex: number; start: number; length: number; sourceStart: number } | null,
  section: MusicSection,
  setNote: (msg: string) => void
): void {
  if (!d || !p || !d.moved || p.id !== d.id) return
  const same = p.start === d.origin.start && p.length === d.origin.length && p.sourceStart === d.origin.sourceStart
  if (d.mode === 'move') {
    if (same && p.trackIndex === d.trackIndex) return
    const target = section.tracks[p.trackIndex]
    const err = musicCommand({ op: 'moveClip', id: d.id, start: p.start, ...(p.trackIndex !== d.trackIndex && target ? { trackId: target.id } : {}) })
    if (err) setNote(err)
  } else if (!same) {
    const err = musicCommand({ op: 'trimClip', id: d.id, sourceStart: p.sourceStart, length: p.length, start: p.start })
    if (err) setNote(err)
  }
}

export function arrangementKeyDown(
  e: React.KeyboardEvent,
  ctx: {
    selected: readonly string[]
    section: MusicSection
    heights: import('../../../../shared/music/trackHeights').TrackHeights
    ids: string[]
    editHeights: (next: import('../../../../shared/music/trackHeights').TrackHeights) => void
    setNote: (msg: string) => void
    setSelected: typeof setSelectedClips
  }
): void {
  if ((e.target as HTMLElement).closest('input, select, textarea')) return
  const edit = clipEditKeyAction(e)
  if (edit && ctx.selected.length === 1) {
    e.preventDefault()
    const err = runClipEdit(edit)
    if (err) ctx.setNote(err)
    return
  }
  if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
    e.preventDefault()
    ctx.editHeights(zoomHeights(ctx.heights, ctx.ids, e.key === 'ArrowUp' ? 1.25 : 0.8))
  } else if ((e.key === 'Delete' || e.key === 'Backspace') && ctx.selected.length) {
    e.preventDefault()
    const gone = ctx.selected
    ctx.setSelected([])
    for (const id of gone) {
      const err = musicCommand({ op: 'removeClip', id })
      if (err) ctx.setNote(err)
    }
  } else if (e.key === 'Escape') ctx.setSelected([])
  else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    ctx.setSelected(ctx.section.tracks.flatMap((t) => (t.clips ?? []).map((c) => c.id)))
  }
}

export function arrangementScrollerScroll(left: number, linked: boolean, setScrollPx: (px: number) => void): void {
  setScrollPx(left)
  if (linked) patchCombinedAxis({ scrollX: left })
}

export function arrangementDragOver(e: React.DragEvent, inView: boolean, setOver: (v: boolean) => void): void {
  if (inView) return
  if (e.dataTransfer.types.includes('Files') || e.dataTransfer.types.includes('application/x-mm-assets')) {
    e.preventDefault()
    setOver(true)
  }
}

export function arrangementClipDownSelect(
  e: React.PointerEvent,
  c: MusicClip,
  selected: readonly string[],
  setSelected: typeof setSelectedClips
): void {
  const next =
    selected.includes(c.id) && !e.ctrlKey && !e.shiftKey
      ? selected
      : selectClip(selected, c.id, e.ctrlKey || e.shiftKey || e.metaKey)
  setSelected((s) => (s.includes(c.id) && !e.ctrlKey && !e.shiftKey ? s : selectClip(s, c.id, e.ctrlKey || e.shiftKey || e.metaKey)))
  const music = readMusic(getState().project.music)
  if (music.status === 'ok') arrangementPrimeSnapTransients(music.section, next, musicSampleRate())
}
