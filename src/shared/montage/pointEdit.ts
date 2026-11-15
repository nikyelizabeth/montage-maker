/**
 * Three- and four-point edits from source marks onto a program lane (CE-3pt-core).
 * Pure arrangement mutations; callers wrap each call in one oplayer op (one undo step) and run
 * `settleEdits` (the helpers below call it). Patent-safe model: ripple + sync lock + link groups
 * (link groups do not shift peer clips; sync lock does).
 */
import {
  editFrameLen,
  insertClips,
  locate,
  removeClips,
  settleEdits,
  snapEditSeconds,
  splitClip,
  type ClipRef
} from './edit'
import {
  laneTimeAt,
  lockRefusalForPanel,
  panelFlags,
  syncPanelPeers,
  syncShiftInsert,
  type LaneLockFlags
} from './laneLock'
import type { Arrangement, ClipInstance, Scene, ScenePanel } from './model'
import { clampSpeed, clipSpeed, SPEED_MAX, SPEED_MIN } from './speed'
import type { MediaItem } from '../types'

export type { LaneLockFlags }
export { panelFlags as laneFlags, syncPanelPeers as syncPeers, laneTimeAt }

export interface PointMarks {
  srcIn?: number
  srcOut?: number
  timelineIn?: number
  timelineOut?: number
}

export interface ResolvedPoints {
  srcIn: number
  srcOut: number
  timelineIn: number
  timelineOut: number
}

export type PointEditOk<T = void> = { ok: true; result: T }
export type PointEditFail = { ok: false; reason: string }
export type PointEditResult<T = void> = PointEditOk<T> | PointEditFail

const defined = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

/**
 * Any three of {src in, src out, timeline in, timeline out} infer the fourth at speed 1
 * (source span = timeline span). Four points are returned as given (caller decides speed).
 */
export function inferPoints(m: PointMarks, fps: number): PointEditResult<ResolvedPoints> {
  const keys = ['srcIn', 'srcOut', 'timelineIn', 'timelineOut'] as const
  const have = keys.filter((k) => defined(m[k]))
  if (have.length < 3) return { ok: false, reason: 'Mark any three of source In/Out and timeline In/Out.' }
  if (have.length > 4) return { ok: false, reason: 'Too many mark points.' }
  let srcIn = m.srcIn
  let srcOut = m.srcOut
  let timelineIn = m.timelineIn
  let timelineOut = m.timelineOut
  if (have.length === 3) {
    if (!defined(timelineOut) && defined(timelineIn) && defined(srcIn) && defined(srcOut)) {
      timelineOut = timelineIn + (srcOut - srcIn)
    } else if (!defined(timelineIn) && defined(timelineOut) && defined(srcIn) && defined(srcOut)) {
      timelineIn = timelineOut - (srcOut - srcIn)
    } else if (!defined(srcOut) && defined(srcIn) && defined(timelineIn) && defined(timelineOut)) {
      srcOut = srcIn + (timelineOut - timelineIn)
    } else if (!defined(srcIn) && defined(srcOut) && defined(timelineIn) && defined(timelineOut)) {
      srcIn = srcOut - (timelineOut - timelineIn)
    } else {
      return { ok: false, reason: 'Those three marks cannot infer the fourth.' }
    }
  }
  if (!defined(srcIn) || !defined(srcOut) || !defined(timelineIn) || !defined(timelineOut)) {
    return { ok: false, reason: 'Mark any three of source In/Out and timeline In/Out.' }
  }
  const frame = editFrameLen(fps)
  srcIn = snapEditSeconds(Math.max(0, srcIn), fps)
  srcOut = snapEditSeconds(Math.max(0, srcOut), fps)
  timelineIn = snapEditSeconds(timelineIn, fps)
  timelineOut = snapEditSeconds(timelineOut, fps)
  if (srcOut - srcIn < frame - 1e-9) return { ok: false, reason: 'Source In and Out must span at least one frame.' }
  if (timelineOut - timelineIn < frame - 1e-9) return { ok: false, reason: 'Timeline In and Out must span at least one frame.' }
  if (srcIn < 0 || timelineIn < 0) return { ok: false, reason: 'Mark times cannot be negative.' }
  return { ok: true, result: { srcIn, srcOut, timelineIn, timelineOut } }
}

/** Speed that fits source span into timeline span; null when outside SPEED_MIN..SPEED_MAX. */
export function fitSpeed(srcSpan: number, timelineSpan: number): { speed: number } | { reason: string } {
  if (!(timelineSpan > 0) || !(srcSpan > 0)) return { reason: 'Fit-to-fill needs a positive source and timeline span.' }
  const speed = clampSpeed(srcSpan / timelineSpan)
  const raw = srcSpan / timelineSpan
  if (raw < SPEED_MIN - 1e-9 || raw > SPEED_MAX + 1e-9) {
    return { reason: `Fit-to-fill speed must be between ${SPEED_MIN}× and ${SPEED_MAX}× (needed ${Math.round(raw * 1000) / 1000}×).` }
  }
  return { speed }
}

function ownPanel(scene: Scene, panelId: string): ScenePanel | null {
  const panel = scene.panels.find((p) => p.id === panelId)
  if (!panel || panel.mirrorOf !== null) return null
  return panel
}

function clipAtLaneTime(panel: ScenePanel, laneTime: number): ClipInstance | null {
  return panel.clips.find((c) => laneTime >= c.start - 1e-9 && laneTime < c.start + c.duration - 1e-9) ?? null
}

function splitAt(a: Arrangement, scene: Scene, panel: ScenePanel, laneTime: number, fps: number, item: MediaItem | undefined): void {
  const t = snapEditSeconds(laneTime, fps)
  const c = clipAtLaneTime(panel, t)
  if (!c) return
  const fromStart = t - c.start
  const frame = editFrameLen(fps)
  if (fromStart < frame - 1e-9 || fromStart > c.duration - frame + 1e-9) return
  splitClip(a, { scene: scene.id, panel: panel.id, clip: c.id }, t, fps, item)
}

/**
 * Opens [from, to) on a lane: splits edges, removes interior clips, returns the `before` id for
 * insert (first clip that starts at/after `to`, or null at end). Caller inserts a clip of length
 * `to - from` to keep later material unmoved when lengths match.
 */
function openRange(a: Arrangement, scene: Scene, panel: ScenePanel, from: number, to: number, fps: number, item: MediaItem | undefined): string | null {
  const lo = snapEditSeconds(from, fps)
  const hi = snapEditSeconds(to, fps)
  splitAt(a, scene, panel, lo, fps, item)
  splitAt(a, scene, panel, hi, fps, item)
  const drop: ClipRef[] = panel.clips
    .filter((c) => c.start >= lo - 1e-9 && c.start + c.duration <= hi + 1e-9)
    .map((c) => ({ scene: scene.id, panel: panel.id, clip: c.id }))
  if (drop.length) removeClips(a, drop)
  const next = panel.clips.find((c) => c.start >= hi - 1e-9)
  return next?.id ?? null
}

function findBefore(panel: ScenePanel, laneTime: number): string | null {
  const t = laneTime
  const next = panel.clips.find((c) => c.start >= t - 1e-9)
  return next?.id ?? null
}

export interface InsertArgs {
  sceneId: string
  panelId: string
  media: MediaItem
  /** Lane-local or montage? Callers pass resolved timeline In/Out as montage times; we convert. */
  points: ResolvedPoints
}

/**
 * Insert: ripple later clips on this lane; sync-locked peers get a black filler of the same length
 * at the same lane-local time so their later clips shift by the same Δ. Link groups are untouched.
 */
export function editInsert(a: Arrangement, args: InsertArgs, fps: number, autoCrossfade = 0): PointEditResult<{ refs: ClipRef[] }> {
  const scene = a.scenes.find((s) => s.id === args.sceneId)
  const panel = scene ? ownPanel(scene, args.panelId) : null
  if (!scene || !panel) return { ok: false, reason: 'That scene or panel is not there, or the panel only mirrors another.' }
  const locked = lockRefusalForPanel(panel)
  if (locked) return { ok: false, reason: locked }
  const srcSpan = args.points.srcOut - args.points.srcIn
  const laneAt = laneTimeAt(scene, panel, args.points.timelineIn)
  // Mid-clip insert: split so the new clip lands at the mark.
  splitAt(a, scene, panel, laneAt, fps, args.media)
  const before = findBefore(panel, laneAt)
  const made = insertClips(a, scene.id, panel.id, before, [{ item: args.media, seconds: srcSpan, trimIn: args.points.srcIn }], fps)
  if (!made.length) return { ok: false, reason: 'Nothing was inserted.' }
  const dur = made.reduce((s, r) => s + (locate(a, r)?.clip.duration ?? 0), 0)
  syncShiftInsert(a, scene, panel.id, args.points.timelineIn, dur, fps, autoCrossfade)
  settleEdits(a, fps)
  return { ok: true, result: { refs: made } }
}

/**
 * Overwrite: replace [timelineIn, timelineOut) on the lane with the marked source (no net ripple of
 * later material when the replaced span matches the new clip length). Sync lock does not apply.
 */
export function editOverwrite(a: Arrangement, args: InsertArgs, fps: number): PointEditResult<{ refs: ClipRef[] }> {
  const scene = a.scenes.find((s) => s.id === args.sceneId)
  const panel = scene ? ownPanel(scene, args.panelId) : null
  if (!scene || !panel) return { ok: false, reason: 'That scene or panel is not there, or the panel only mirrors another.' }
  const locked = lockRefusalForPanel(panel)
  if (locked) return { ok: false, reason: locked }
  const lo = laneTimeAt(scene, panel, args.points.timelineIn)
  const hi = laneTimeAt(scene, panel, args.points.timelineOut)
  const span = snapEditSeconds(hi - lo, fps)
  const before = openRange(a, scene, panel, lo, hi, fps, args.media)
  const made = insertClips(a, scene.id, panel.id, before, [{ item: args.media, seconds: span, trimIn: args.points.srcIn }], fps)
  // Keep source Out honour: when timeline span differs from source span at speed 1, trimIn stays;
  // duration is the timeline span (overwrite footprint).
  if (made[0]) {
    const c = locate(a, made[0])?.clip
    if (c) c.duration = Math.max(editFrameLen(fps), span)
  }
  settleEdits(a, fps)
  return { ok: true, result: { refs: made } }
}

export interface ReplaceArgs {
  ref: ClipRef
  media: MediaItem
  srcIn: number
  srcOut: number
}

/**
 * Replace: keep the clip's timeline duration and speed; refuse when the marked source span is not
 * what that clip uses at its current speed. Retiming belongs to fit-to-fill.
 */
export function editReplace(a: Arrangement, args: ReplaceArgs, fps: number): PointEditResult<{ ref: ClipRef }> {
  const at = locate(a, args.ref)
  if (!at) return { ok: false, reason: 'That clip is no longer there.' }
  const locked = lockRefusalForPanel(at.panel)
  if (locked) return { ok: false, reason: locked }
  const srcIn = snapEditSeconds(Math.max(0, args.srcIn), fps)
  const srcOut = snapEditSeconds(Math.max(0, args.srcOut), fps)
  const marked = srcOut - srcIn
  const play = at.clip.duration - at.clip.hold
  const need = play * clipSpeed(at.clip)
  const frame = editFrameLen(fps)
  if (Math.abs(marked - need) > frame / 2) {
    return {
      ok: false,
      reason: `Marked source (${Math.round(marked * 1000) / 1000} s) does not match this clip at its speed (needs ${Math.round(need * 1000) / 1000} s). Use fit-to-fill to retime.`
    }
  }
  at.clip.sourceId = args.media.id
  if (srcIn > 1e-6) at.clip.in = srcIn
  else delete at.clip.in
  delete at.clip.title
  delete at.clip.crop
  settleEdits(a, fps)
  return { ok: true, result: { ref: args.ref } }
}

export interface FitArgs {
  sceneId: string
  panelId: string
  media: MediaItem
  points: ResolvedPoints
}

/**
 * Fit-to-fill: overwrite the timeline range with the marked source retimed to fill it. Refuses
 * outside SPEED_MIN..SPEED_MAX with a clear message.
 */
export function editFitToFill(a: Arrangement, args: FitArgs, fps: number): PointEditResult<{ refs: ClipRef[]; speed: number }> {
  const scene = a.scenes.find((s) => s.id === args.sceneId)
  const panel = scene ? ownPanel(scene, args.panelId) : null
  if (!scene || !panel) return { ok: false, reason: 'That scene or panel is not there, or the panel only mirrors another.' }
  const locked = lockRefusalForPanel(panel)
  if (locked) return { ok: false, reason: locked }
  const srcSpan = args.points.srcOut - args.points.srcIn
  const tlSpan = args.points.timelineOut - args.points.timelineIn
  const speedOr = fitSpeed(srcSpan, tlSpan)
  if ('reason' in speedOr) return { ok: false, reason: speedOr.reason }
  const lo = laneTimeAt(scene, panel, args.points.timelineIn)
  const hi = laneTimeAt(scene, panel, args.points.timelineOut)
  const before = openRange(a, scene, panel, lo, hi, fps, args.media)
  const made = insertClips(a, scene.id, panel.id, before, [{ item: args.media, seconds: tlSpan, trimIn: args.points.srcIn }], fps)
  if (!made[0]) return { ok: false, reason: 'Nothing was placed.' }
  const c = locate(a, made[0])?.clip
  if (!c) return { ok: false, reason: 'Nothing was placed.' }
  c.duration = Math.max(editFrameLen(fps), snapEditSeconds(tlSpan, fps))
  if (speedOr.speed === 1) delete c.speed
  else c.speed = speedOr.speed
  settleEdits(a, fps)
  return { ok: true, result: { refs: made, speed: speedOr.speed } }
}
