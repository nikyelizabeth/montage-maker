import { ENV_MAX_DB, MAX_ENV_POINTS, checkEnvelope, type EnvPoint } from '../../../../shared/music/clipEnvelope'
import { VIEW_MIN_DB } from './envelopeView'

/**
 * MX-3b cp2: pure gesture helpers for the clip gain envelope. Every function returns the NEW full point list (or null = remove the
 * envelope) that the caller sends as ONE `setClipEnvelope` command, so one gesture is one undo step. Time snaps to `grid` samples
 * (0 = no snapping), level snaps to 0.1 dB; a point stays between its neighbours and inside the clip.
 */
const STEP_DB = 0.1
const roundDb = (db: number): number => Math.round(Math.min(ENV_MAX_DB, Math.max(VIEW_MIN_DB, db)) / STEP_DB) * STEP_DB
const clean = (db: number): number => Number(roundDb(db).toFixed(1))

export function snapSample(at: number, clipLength: number, grid: number): number {
  const s = grid > 0 ? Math.round(at / grid) * grid : Math.round(at)
  return Math.min(clipLength, Math.max(0, s))
}

/** First points of a clip without an envelope: a flat line at `db` over the whole clip (Alt+click). */
export function createEnvelope(clipLength: number, db: number): EnvPoint[] {
  return [{ at: 0, db: clean(db) }, { at: clipLength, db: clean(db) }]
}

/** Adds a point at `at`; returns the list and the index of the new point, or null when full. */
export function addPoint(points: readonly EnvPoint[], at: number, db: number, clipLength: number, grid: number): { points: EnvPoint[]; index: number } | null {
  if (points.length >= MAX_ENV_POINTS) return null
  const a = snapSample(at, clipLength, grid)
  let index = points.findIndex((p) => p.at > a)
  if (index < 0) index = points.length
  const out = points.map((p) => ({ ...p }))
  out.splice(index, 0, { at: a, db: clean(db) })
  return { points: out, index }
}

/** Moves point `index` to (at, db): time clamped between its neighbours (equal allowed), level clamped to the range. */
export function movePoint(points: readonly EnvPoint[], index: number, at: number, db: number, clipLength: number, grid: number): EnvPoint[] {
  const out = points.map((p) => ({ ...p }))
  if (index < 0 || index >= out.length) return out
  const lo = index > 0 ? out[index - 1].at : 0
  const hi = index < out.length - 1 ? out[index + 1].at : clipLength
  out[index] = { at: Math.min(hi, Math.max(lo, snapSample(at, clipLength, grid))), db: clean(db) }
  return out
}

/** Removes point `index`; removing the last remaining point removes the envelope (null). */
export function deletePoint(points: readonly EnvPoint[], index: number): EnvPoint[] | null {
  if (index < 0 || index >= points.length) return points.map((p) => ({ ...p }))
  if (points.length <= 1) return null
  return points.filter((_, i) => i !== index).map((p) => ({ ...p }))
}

/** True when the list can be sent (guards against sending something the model would refuse). */
export const envelopeOk = (points: readonly EnvPoint[], clipLength: number): boolean => checkEnvelope(points, clipLength) === null
