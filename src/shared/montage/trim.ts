/**
 * Ripple / roll / slide / slip trim (CE-trim-core). Pure arrangement mutations; callers wrap each
 * gesture in one oplayer op (one undo step). Esc cancel = restore a pre-gesture arrangement snapshot
 * (UI); this module never writes disk. Sources never change — only each clip's in/duration window.
 *
 * Shared with edit.ts (audit):
 * - Frame grid: editFrameLen / snapEditSeconds (rational fps).
 * - Min clip length: one frame.
 * - Handle bounds: video `in` ≥ 0; play window ends at naturalDuration when known; photos/freezes
 *   have no source slip; reverse/freeze refuse slip; roll/slide reuse setClipDuration + trimClipStart.
 * - Gap rules: settleEdits keeps clips back-to-back (no mid-lane gaps). Multi-scene sequences keep
 *   each scene's length (short lanes end black; overrun is cut). Single non-card scene follows longest
 *   lane. Locked lanes refuse. Sync-locked peers get black/silence fillers (lengthen) or close the
 *   same Δ (shorten) via laneLock syncShift*.
 */
import {
  editFrameLen,
  locate,
  setClipDuration,
  settleEdits,
  slipClip,
  snapEditSeconds,
  trimClipStart,
  type ClipRef
} from './edit'
import { lockRefusalForPanel, syncShiftInsert, syncShiftRemove } from './laneLock'
import type { Arrangement, ClipInstance } from './model'
import { clipSpeed } from './speed'
import type { MediaItem } from '../types'

export type TrimLimit =
  | 'none'
  | 'min-duration'
  | 'source-in'
  | 'source-out'
  | 'neighbour-min'
  | 'scene-boundary'
  | 'locked'
  | 'no-neighbour'
  | 'not-applicable'

export interface TrimReport {
  /** Timeline seconds actually applied (signed the same way as the request). */
  applied: number
  requested: number
  limitedBy: TrimLimit
  /** Plain refusal / clamp note when limited or refused. */
  reason?: string
}

export type TrimOk = { ok: true; report: TrimReport }
export type TrimFail = { ok: false; report: TrimReport }
export type TrimResult = TrimOk | TrimFail

export type MediaById = (id: string | null | undefined) => MediaItem | undefined

const near0 = (x: number): boolean => Math.abs(x) < 1e-9

function fail(requested: number, limitedBy: TrimLimit, reason: string): TrimFail {
  return { ok: false, report: { requested, applied: 0, limitedBy, reason } }
}

function ok(requested: number, applied: number, limitedBy: TrimLimit, reason?: string): TrimOk {
  const lim = near0(applied - requested) ? 'none' : limitedBy
  return { ok: true, report: { requested, applied, limitedBy: lim, ...(reason && lim !== 'none' ? { reason } : {}) } }
}

function moving(item: MediaItem | undefined): item is MediaItem {
  return !!item && item.kind !== 'image'
}

function playLen(c: ClipInstance): number {
  return Math.max(0, c.duration - c.hold)
}

function sourceOut(c: ClipInstance, item: MediaItem | undefined): number | null {
  if (!moving(item) || c.freeze || c.reverse) return null
  return (c.in ?? 0) + playLen(c) * clipSpeed(c)
}

/** Max seconds the end edge can grow before the play window hits naturalDuration. */
function maxExtendEnd(c: ClipInstance, item: MediaItem | undefined, fps: number): number {
  if (!moving(item) || c.freeze || c.reverse) return Infinity
  const natural = item.naturalDuration
  if (!natural || natural <= 0) return Infinity
  const out = sourceOut(c, item)
  if (out === null) return Infinity
  return Math.max(0, snapEditSeconds((natural - out) / clipSpeed(c), fps))
}

/** Max seconds the start edge can extend earlier (grow duration, lower `in`). */
function maxExtendStart(c: ClipInstance, item: MediaItem | undefined, fps: number): number {
  if (!moving(item) || c.freeze || c.reverse) return Infinity
  return Math.max(0, snapEditSeconds((c.in ?? 0) / clipSpeed(c), fps))
}

function maxShorten(c: ClipInstance, fps: number): number {
  return Math.max(0, snapEditSeconds(c.duration - editFrameLen(fps), fps))
}

function mediaOf(c: ClipInstance, media: MediaById): MediaItem | undefined {
  return media(c.sourceId)
}

function clampSigned(want: number, maxPos: number, maxNeg: number): { value: number; hit: 'pos' | 'neg' | null } {
  if (want > 0 && want > maxPos + 1e-9) return { value: maxPos, hit: 'pos' }
  if (want < 0 && -want > maxNeg + 1e-9) return { value: -maxNeg, hit: 'neg' }
  return { value: want, hit: null }
}

/**
 * Ripple trim one edge. Positive `delta` moves the edge later (start shortens; end lengthens).
 * Later clips on the lane follow via settleEdits. Sync-locked peers open/close the same Δ.
 */
export function rippleTrim(
  a: Arrangement,
  ref: ClipRef,
  edge: 'start' | 'end',
  delta: number,
  fps: number,
  media: MediaById
): TrimResult {
  const requested = snapEditSeconds(delta, fps)
  if (near0(requested)) return ok(requested, 0, 'none')
  const at = locate(a, ref)
  if (!at) return fail(requested, 'not-applicable', 'That clip is no longer there.')
  const locked = lockRefusalForPanel(at.panel)
  if (locked) return fail(requested, 'locked', locked)

  const c = at.clip
  const item = mediaOf(c, media)
  let limitedBy: TrimLimit = 'none'
  let reason: string | undefined
  let applied = requested

  if (edge === 'start') {
    const { value, hit } = clampSigned(requested, maxShorten(c, fps), maxExtendStart(c, item, fps))
    applied = value
    if (hit === 'pos') {
      limitedBy = 'min-duration'
      reason = 'Clip must stay at least one frame.'
    } else if (hit === 'neg') {
      limitedBy = 'source-in'
      reason = 'Cannot start before the beginning of the source.'
    }
    if (near0(applied)) return fail(requested, limitedBy === 'none' ? 'not-applicable' : limitedBy, reason ?? 'Nothing changed.')

    const dur0 = c.duration
    // Montage time of the start edge before the trim (peers close/open here).
    const syncAt = at.scene.start - at.panel.offset + c.start
    trimClipStart(c, applied, fps, item)
    applied = snapEditSeconds(dur0 - c.duration, fps)
    if (near0(applied)) return fail(requested, limitedBy === 'none' ? 'not-applicable' : limitedBy, reason ?? 'Nothing changed.')

    settleEdits(a, fps)
    if (at.panel.syncLock === true) {
      const scene = a.scenes.find((s) => s.id === at.scene.id)
      if (scene) {
        if (applied > 0) syncShiftRemove(a, scene, at.panel.id, syncAt, applied, fps)
        else syncShiftInsert(a, scene, at.panel.id, syncAt, -applied, fps)
        settleEdits(a, fps)
      }
    }
    return ok(requested, applied, limitedBy, reason)
  }

  // End edge
  const { value, hit } = clampSigned(requested, maxExtendEnd(c, item, fps), maxShorten(c, fps))
  applied = value
  if (hit === 'pos') {
    limitedBy = 'source-out'
    reason = 'Cannot play past the end of the source.'
  } else if (hit === 'neg') {
    limitedBy = 'min-duration'
    reason = 'Clip must stay at least one frame.'
  }
  if (near0(applied)) return fail(requested, limitedBy === 'none' ? 'not-applicable' : limitedBy, reason ?? 'Nothing changed.')

  const end0 = at.scene.start - at.panel.offset + c.start + c.duration
  const dur0 = c.duration
  setClipDuration(c, c.duration + applied, fps)
  applied = snapEditSeconds(c.duration - dur0, fps)
  if (near0(applied)) return fail(requested, limitedBy === 'none' ? 'not-applicable' : limitedBy, reason ?? 'Nothing changed.')

  settleEdits(a, fps)
  if (at.panel.syncLock === true) {
    const scene = a.scenes.find((s) => s.id === at.scene.id)
    if (scene) {
      if (applied > 0) syncShiftInsert(a, scene, at.panel.id, end0, applied, fps)
      else syncShiftRemove(a, scene, at.panel.id, end0 + applied, -applied, fps)
      settleEdits(a, fps)
    }
  }
  return ok(requested, applied, limitedBy, reason)
}

/**
 * Roll: move the edit between this clip and the next on the same lane. Positive `delta` makes this
 * clip longer and the next shorter (edit moves later). Lane length stays put.
 */
export function rollTrim(a: Arrangement, ref: ClipRef, delta: number, fps: number, media: MediaById): TrimResult {
  const requested = snapEditSeconds(delta, fps)
  if (near0(requested)) return ok(requested, 0, 'none')
  const at = locate(a, ref)
  if (!at) return fail(requested, 'not-applicable', 'That clip is no longer there.')
  const locked = lockRefusalForPanel(at.panel)
  if (locked) return fail(requested, 'locked', locked)
  const left = at.clip
  const right = at.panel.clips[at.index + 1]
  if (!right) return fail(requested, 'no-neighbour', 'Roll needs a clip immediately after this one on the same lane.')

  const leftItem = mediaOf(left, media)
  const rightItem = mediaOf(right, media)
  let limitedBy: TrimLimit = 'none'
  let reason: string | undefined

  const maxPos = Math.min(maxExtendEnd(left, leftItem, fps), maxShorten(right, fps))
  const maxNeg = Math.min(maxShorten(left, fps), maxExtendStart(right, rightItem, fps))
  const { value, hit } = clampSigned(requested, maxPos, maxNeg)
  const appliedWant = value
  if (hit === 'pos') {
    limitedBy = maxExtendEnd(left, leftItem, fps) <= maxShorten(right, fps) + 1e-9 ? 'source-out' : 'neighbour-min'
    reason = limitedBy === 'source-out' ? 'Cannot play past the end of the source.' : 'Neighbour must stay at least one frame.'
  } else if (hit === 'neg') {
    limitedBy = maxExtendStart(right, rightItem, fps) <= maxShorten(left, fps) + 1e-9 ? 'source-in' : 'min-duration'
    reason = limitedBy === 'source-in' ? 'Cannot start before the beginning of the source.' : 'Clip must stay at least one frame.'
  }
  if (near0(appliedWant)) return fail(requested, limitedBy === 'none' ? 'min-duration' : limitedBy, reason ?? 'Nothing to roll.')

  const left0 = left.duration
  setClipDuration(left, left.duration + appliedWant, fps)
  const applied = snapEditSeconds(left.duration - left0, fps)
  trimClipStart(right, applied, fps, rightItem)
  settleEdits(a, fps)
  if (near0(applied)) return fail(requested, 'not-applicable', 'Nothing changed.')
  return ok(requested, applied, limitedBy, reason)
}

/**
 * Slide: move a clip earlier/later between its two neighbours. The clip keeps its length and source
 * window; neighbours absorb the opposite on the shared edges. Positive `delta` moves the clip later.
 */
export function slideTrim(a: Arrangement, ref: ClipRef, delta: number, fps: number, media: MediaById): TrimResult {
  const requested = snapEditSeconds(delta, fps)
  if (near0(requested)) return ok(requested, 0, 'none')
  const at = locate(a, ref)
  if (!at) return fail(requested, 'not-applicable', 'That clip is no longer there.')
  const locked = lockRefusalForPanel(at.panel)
  if (locked) return fail(requested, 'locked', locked)
  const mid = at.clip
  const left = at.panel.clips[at.index - 1]
  const right = at.panel.clips[at.index + 1]
  if (!left || !right) return fail(requested, 'no-neighbour', 'Slide needs a clip on both sides of this one.')

  const leftItem = mediaOf(left, media)
  const rightItem = mediaOf(right, media)
  const midDur = mid.duration
  const midIn = mid.in
  let limitedBy: TrimLimit = 'none'
  let reason: string | undefined

  const maxPos = Math.min(maxExtendEnd(left, leftItem, fps), maxShorten(right, fps))
  const maxNeg = Math.min(maxShorten(left, fps), maxExtendStart(right, rightItem, fps))
  const { value, hit } = clampSigned(requested, maxPos, maxNeg)
  const appliedWant = value
  if (hit === 'pos') {
    limitedBy = maxExtendEnd(left, leftItem, fps) <= maxShorten(right, fps) + 1e-9 ? 'source-out' : 'neighbour-min'
    reason = limitedBy === 'source-out' ? 'Cannot play past the end of the source.' : 'Neighbour must stay at least one frame.'
  } else if (hit === 'neg') {
    limitedBy = maxExtendStart(right, rightItem, fps) <= maxShorten(left, fps) + 1e-9 ? 'source-in' : 'min-duration'
    reason = limitedBy === 'source-in' ? 'Cannot start before the beginning of the source.' : 'Clip must stay at least one frame.'
  }
  if (near0(appliedWant)) return fail(requested, limitedBy === 'none' ? 'neighbour-min' : limitedBy, reason ?? 'Nothing to slide.')

  const left0 = left.duration
  setClipDuration(left, left.duration + appliedWant, fps)
  const applied = snapEditSeconds(left.duration - left0, fps)
  trimClipStart(right, applied, fps, rightItem)
  mid.duration = midDur
  if (midIn !== undefined) mid.in = midIn
  else delete mid.in
  settleEdits(a, fps)
  if (near0(applied)) return fail(requested, 'not-applicable', 'Nothing changed.')
  return ok(requested, applied, limitedBy, reason)
}

/**
 * Slip: reuse slipClip. `delta` is montage seconds (drag right → earlier source).
 */
export function slipTrim(a: Arrangement, ref: ClipRef, delta: number, fps: number, media: MediaById): TrimResult {
  const requested = snapEditSeconds(delta, fps)
  if (near0(requested)) return ok(requested, 0, 'none')
  const at = locate(a, ref)
  if (!at) return fail(requested, 'not-applicable', 'That clip is no longer there.')
  const locked = lockRefusalForPanel(at.panel)
  if (locked) return fail(requested, 'locked', locked)
  const item = mediaOf(at.clip, media)
  if (!moving(item) || at.clip.freeze || at.clip.reverse) {
    return fail(requested, 'not-applicable', 'Slip needs a forward video clip.')
  }
  const before = at.clip.in ?? 0
  const start = at.clip.start
  const dur = at.clip.duration
  const srcDelta = slipClip(at.clip, requested, fps, item)
  at.clip.start = start
  at.clip.duration = dur
  settleEdits(a, fps)
  if (near0(srcDelta)) {
    const natural = item.naturalDuration
    const maxIn = natural && natural > 0 ? Math.max(0, natural - dur * clipSpeed(at.clip)) : Infinity
    const limitedBy: TrimLimit =
      before <= 1e-9 && requested > 0 ? 'source-in' : before >= maxIn - 1e-9 && requested < 0 ? 'source-out' : 'not-applicable'
    return fail(
      requested,
      limitedBy,
      limitedBy === 'source-in' ? 'Already at the start of the source.' : limitedBy === 'source-out' ? 'Already at the end of the source.' : 'Nothing changed.'
    )
  }
  // slipClip returns Δin (source seconds); requested drag is opposite on the timeline.
  const applied = snapEditSeconds(-srcDelta / clipSpeed(at.clip), fps)
  const limited = Math.abs(applied) + 1e-6 < Math.abs(requested)
  return ok(requested, applied, limited ? (requested < 0 ? 'source-out' : 'source-in') : 'none')
}
