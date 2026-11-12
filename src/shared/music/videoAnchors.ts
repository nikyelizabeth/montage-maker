/**
 * FC3: beat / frame / sample / absolute anchors on montage video clips.
 * Conversion stays in timebase.ts; this module only stores and relocates clip fields.
 */
import type { ClipInstance } from '../montage/model'
import {
  captureAnchor,
  resolveAnchorToSeconds,
  relocateAnchorAfterTempoChange,
  type Fps,
  type TempoMap,
  type TimeAnchorKind,
  type TimeAnchorValue,
} from './timebase'

export type VideoClipAnchorFields = Pick<ClipInstance, 'start' | 'timeAnchor' | 'anchorTick' | 'anchorFrame' | 'anchorSample'>

export function videoTimeAnchorOf(c: VideoClipAnchorFields): TimeAnchorKind {
  return c.timeAnchor ?? 'absolute'
}

export function videoAnchorValue(c: VideoClipAnchorFields): TimeAnchorValue {
  const kind = videoTimeAnchorOf(c)
  if (kind === 'beat') {
    if (typeof c.anchorTick !== 'number' || !Number.isFinite(c.anchorTick)) {
      throw new Error('beat-anchored clip needs anchorTick')
    }
    return { kind, value: c.anchorTick }
  }
  if (kind === 'frame') {
    if (typeof c.anchorFrame !== 'number' || !Number.isSafeInteger(c.anchorFrame)) {
      throw new Error('frame-anchored clip needs anchorFrame')
    }
    return { kind, value: c.anchorFrame }
  }
  if (kind === 'sample') {
    if (typeof c.anchorSample !== 'number' || !Number.isSafeInteger(c.anchorSample)) {
      throw new Error('sample-anchored clip needs anchorSample')
    }
    return { kind, value: c.anchorSample }
  }
  return { kind: 'absolute', value: c.start }
}

/** Persist an anchor kind on a clip from its current absolute `start` seconds. */
export function setVideoClipAnchor(c: ClipInstance, kind: TimeAnchorKind, tempo: TempoMap, fps: Fps): void {
  const sample = Math.round(c.start * tempo.sr)
  const a = captureAnchor(kind, sample < 0 ? 0 : sample, tempo, fps)
  c.timeAnchor = kind
  delete c.anchorTick
  delete c.anchorFrame
  delete c.anchorSample
  if (kind === 'beat') c.anchorTick = a.value
  else if (kind === 'frame') c.anchorFrame = a.value
  else if (kind === 'sample') c.anchorSample = a.value
  c.start = resolveAnchorToSeconds(a, tempo, fps)
}

/** Recompute `start` from the stored anchor (e.g. after tempo/fps/sr change). */
export function refreshVideoClipStart(c: ClipInstance, tempo: TempoMap, fps: Fps): void {
  if (videoTimeAnchorOf(c) === 'absolute') return
  c.start = resolveAnchorToSeconds(videoAnchorValue(c), tempo, fps)
}

/**
 * Tempo change: only beat-anchored clips move their absolute `start`.
 * Frame / sample / absolute keep their stored unit and absolute seconds (samples/frames
 * are independent of tempo — same rule as timebase `locateAfterTempoChange` for absolute).
 */
export function relocateVideoClipAfterTempoChange(c: ClipInstance, before: TempoMap, after: TempoMap, fps: Fps): void {
  const kind = videoTimeAnchorOf(c)
  if (kind === 'absolute') return
  if (kind === 'beat') {
    const relocated = relocateAnchorAfterTempoChange(videoAnchorValue(c), before, after, fps)
    c.anchorTick = relocated.value
    c.start = resolveAnchorToSeconds(relocated, after, fps)
    return
  }
  // frame / sample: stored index unchanged; refresh start if sample rate of maps ever diverged (refused above).
  refreshVideoClipStart(c, after, fps)
}

/** Walk every clip in an arrangement-like tree and relocate beat-anchored ones. */
export function relocateArrangementClipsAfterTempoChange(
  scenes: ReadonlyArray<{ panels: ReadonlyArray<{ clips: ClipInstance[] }> }>,
  before: TempoMap,
  after: TempoMap,
  fps: Fps,
): number {
  let n = 0
  for (const scene of scenes) {
    for (const panel of scene.panels) {
      for (const clip of panel.clips) {
        const start0 = clip.start
        relocateVideoClipAfterTempoChange(clip, before, after, fps)
        if (clip.start !== start0) n++
      }
    }
  }
  return n
}
