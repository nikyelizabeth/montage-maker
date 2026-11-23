import type { MulticamGroup, MulticamSwitch } from '../montage/model'
import { addSwitch, angleState, removeSwitch, MULTICAM_OFFSET_MAX, type AngleState } from './multicam'
import { framesToSeconds, secondsToFrames, type Fps } from '../music/timebase'

/**
 * Multicam angle switching (MC-switch-export, pure layer). Cuts are frame-aligned ordinary switch events on
 * `MulticamGroup.switches`; every edit returns new groups (the caller wraps it in one undoable store action, so
 * undo/redo is the project's normal history). `resolveSwitchPlan` is the single resolution used by BOTH preview
 * and export, so the two agree at every cut by construction (same frames, same source times). No I/O, never
 * waits: safe off the audio thread.
 */

export type AudioMode = 'reference' | 'follow'

/** Group time (seconds) snapped to the nearest frame of `fps` (frame-aligned cut). */
export function snapToFrame(t: number, fps: Fps): number {
  return framesToSeconds(secondsToFrames(Math.max(0, t), fps, 'round'), fps)
}

const frameOf = (t: number, fps: Fps): number => secondsToFrames(Math.max(0, t), fps, 'round')

/**
 * Cuts to `angleId` at the playhead frame. A cut already on that frame (same track `take`) is REPLACED, never
 * stacked; otherwise a new switch is added. Unknown group/angle or non-finite time: groups unchanged (null).
 */
export function cutToAngle(groups: MulticamGroup[] | undefined, groupId: string, t: number, angleId: string, fps: Fps, take?: MulticamSwitch['take']): { groups: MulticamGroup[]; switchId: string } | null {
  if (!Number.isFinite(t)) return null
  const g = groups?.find((x) => x.id === groupId)
  if (!g) return null
  const frame = frameOf(t, fps)
  const at = snapToFrame(t, fps)
  const sameTake = (s: MulticamSwitch): boolean => (s.take ?? 'both') === (take ?? 'both')
  const existing = g.switches.find((s) => frameOf(s.at, fps) === frame && sameTake(s))
  let base = groups
  if (existing) base = removeSwitch(groups, groupId, existing.id)
  return addSwitch(base, groupId, at, angleId, take)
}

/** Moves a switch to the frame nearest `t`. Refused (unchanged) when another cut of the same take already sits on that frame. */
export function trimSwitch(groups: MulticamGroup[] | undefined, groupId: string, switchId: string, t: number, fps: Fps): MulticamGroup[] | undefined {
  if (!Number.isFinite(t) || !groups) return groups
  const g = groups.find((x) => x.id === groupId)
  const sw = g?.switches.find((s) => s.id === switchId)
  if (!g || !sw) return groups
  const at = Math.min(MULTICAM_OFFSET_MAX, snapToFrame(t, fps))
  const frame = frameOf(at, fps)
  if (g.switches.some((s) => s.id !== switchId && frameOf(s.at, fps) === frame && (s.take ?? 'both') === (sw.take ?? 'both'))) return groups
  return groups.map((x) => (x.id !== groupId ? x : { ...x, switches: x.switches.map((s) => (s.id === switchId ? { ...s, at } : s)).sort((a, b) => a.at - b.at) }))
}

/** Replaces which angle an existing cut shows (the cut time is unchanged). Unknown ids: unchanged. */
export function replaceSwitchAngle(groups: MulticamGroup[] | undefined, groupId: string, switchId: string, angleId: string): MulticamGroup[] | undefined {
  const g = groups?.find((x) => x.id === groupId)
  if (!groups || !g || !g.angles.some((a) => a.id === angleId) || !g.switches.some((s) => s.id === switchId)) return groups
  return groups.map((x) => (x.id !== groupId ? x : { ...x, switches: x.switches.map((s) => (s.id === switchId ? { ...s, angleId } : s)) }))
}

export interface SwitchSegment {
  /** Inclusive start / exclusive end, in whole frames of the group timeline. */
  startFrame: number
  endFrame: number
  videoAngleId: string | null
  audioAngleId: string | null
  videoState: AngleState | null
  audioState: AngleState | null
  /** Source time (seconds) of each track's first frame: groupTime + angle.offset. */
  videoSourceStart: number | null
  audioSourceStart: number | null
}

export interface SwitchPlanOptions {
  fps: Fps
  /** Length of the timeline in frames. */
  frames: number
  audioMode?: AudioMode
  available?: ReadonlySet<string>
  online?: ReadonlySet<string>
}

/**
 * Resolves the group into back-to-back frame-aligned segments covering [0, frames).
 * Video: starts on the first angle, then follows `take` video|both cuts. Audio: `reference` = always the
 * reference-audio angle (continuous, ignores cuts); `follow` = starts on the first angle then follows `take`
 * audio|both cuts. Nothing is substituted for a missing angle: state is reported (caller shows black/silence).
 */
export function resolveSwitchPlan(group: MulticamGroup, o: SwitchPlanOptions): SwitchSegment[] {
  const frames = Math.max(0, Math.floor(o.frames))
  if (!frames) return []
  const mode = o.audioMode ?? 'reference'
  const available = o.available ?? new Set(group.angles.map((a) => a.sourceId))
  const byId = new Map(group.angles.map((a) => [a.id, a]))
  const first = group.angles[0]?.id ?? null
  const cuts = group.switches
    .map((s) => ({ s, frame: Math.min(frames, Math.max(0, frameOf(s.at, o.fps))) }))
    .sort((a, b) => a.frame - b.frame || a.s.at - b.s.at)
  const bounds = [...new Set([0, ...cuts.map((c) => c.frame), frames])].sort((a, b) => a - b)
  let video = first
  let audio = mode === 'reference' ? group.referenceAudioAngleId ?? null : first
  let ci = 0
  const out: SwitchSegment[] = []
  for (let i = 0; i < bounds.length - 1; i++) {
    const start = bounds[i]!
    while (ci < cuts.length && cuts[ci]!.frame <= start) {
      const { s } = cuts[ci]!
      const take = s.take ?? 'both'
      if (take !== 'audio') video = s.angleId
      if (mode === 'follow' && take !== 'video') audio = s.angleId
      ci++
    }
    const end = bounds[i + 1]!
    const t0 = framesToSeconds(start, o.fps)
    const v = video ? byId.get(video) : undefined
    const a = audio ? byId.get(audio) : undefined
    out.push({
      startFrame: start,
      endFrame: end,
      videoAngleId: v ? v.id : null,
      audioAngleId: a ? a.id : null,
      videoState: v ? angleState(v, available, o.online) : null,
      audioState: a ? angleState(a, available, o.online) : null,
      videoSourceStart: v ? t0 + v.offset : null,
      audioSourceStart: a ? t0 + a.offset : null
    })
  }
  return out
}

/** The segment covering `frame` (preview and export both call this on the same plan). */
export function segmentAtFrame(plan: readonly SwitchSegment[], frame: number): SwitchSegment | null {
  let lo = 0
  let hi = plan.length - 1
  while (lo <= hi) {
    const mid = (lo + hi) >> 1
    const s = plan[mid]!
    if (frame < s.startFrame) hi = mid - 1
    else if (frame >= s.endFrame) lo = mid + 1
    else return s
  }
  return null
}

export interface SwitchSpan {
  /** Position on the group timeline and length, seconds (whole frames). */
  start: number
  duration: number
  /** `MediaItem.id` and seconds into that source where the span begins; never invented for a missing angle. */
  sourceId: string
  in: number
  angleId: string
}

export interface LoweredSwitchPlan {
  video: SwitchSpan[]
  audio: SwitchSpan[]
}

function lower(plan: readonly SwitchSegment[], fps: Fps, which: 'video' | 'audio', srcOf: (angleId: string) => string | undefined): SwitchSpan[] {
  const out: SwitchSpan[] = []
  for (const s of plan) {
    const angleId = which === 'video' ? s.videoAngleId : s.audioAngleId
    const state = which === 'video' ? s.videoState : s.audioState
    const from = which === 'video' ? s.videoSourceStart : s.audioSourceStart
    if (!angleId || from === null || state !== 'ready') continue
    const sourceId = srcOf(angleId)
    if (!sourceId) continue
    let start = framesToSeconds(s.startFrame, fps)
    let duration = framesToSeconds(s.endFrame, fps) - start
    // The angle does not exist yet (negative source time): delay the span so picture stays in sync; the gap stays black.
    if (from < 0) {
      start += -from
      duration -= -from
      if (duration <= 1e-9) continue
    }
    const prev = out[out.length - 1]
    // Back-to-back spans of one angle that continue the same source time merge (no needless seam).
    if (prev && prev.angleId === angleId && Math.abs(prev.start + prev.duration - start) < 1e-9 && Math.abs(prev.in + prev.duration - from) < 1e-9) {
      prev.duration += duration
      continue
    }
    out.push({ start, duration, sourceId, in: Math.max(0, from), angleId })
  }
  return out
}

/**
 * Lowers a resolved plan to ordinary clip spans (ClipInstance start/duration/in + sourceId), so export and
 * preview feed the SAME frame-exact spans through their existing clip paths. A segment whose angle is
 * absent/offline yields no span (black/silence gap), never another angle's media.
 */
export function lowerSwitchPlan(group: MulticamGroup, plan: readonly SwitchSegment[], fps: Fps): LoweredSwitchPlan {
  const src = new Map(group.angles.map((a) => [a.id, a.sourceId]))
  const srcOf = (id: string) => src.get(id)
  return { video: lower(plan, fps, 'video', srcOf), audio: lower(plan, fps, 'audio', srcOf) }
}
