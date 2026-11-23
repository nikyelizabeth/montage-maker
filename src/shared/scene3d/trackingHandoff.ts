/**
 * Tracking hand-off CONSUMER. Reads a versioned JSON camera path produced by an external tracker and turns it into the
 * scene's existing keyframe tracks. There is no tracker in the app (producer is planned for 1.8.18); nothing here
 * executes file content or touches disk/network.
 *
 * Schema v1 (JSON):
 * {
 *   "schema": "montage.tracking-handoff", "version": 1,
 *   "units": "metres", "fps": 24,
 *   "frames": [ { "t": 0, "position": [x,y,z], "rotation": [rx,ry,rz], "fovDeg": 50 } ],   // rotation = XYZ Euler degrees (see README)
 *   "points": [ { "id": "p1", "position": [x,y,z], "confidence": 0.9 } ]                     // optional
 * }
 */
import type { Keyframe } from '../montage/keyframes'
import { SCENE3D_LIMITS } from './limits'

export const TRACKING_SCHEMA = 'montage.tracking-handoff'
export const TRACKING_LIMITS = { maxBytes: 32 * 1024 * 1024, maxFrames: 100_000, maxPoints: 10_000, maxAbs: 1e6 } as const

export class TrackingHandoffError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TrackingHandoffError'
  }
}

export interface TrackingPoint {
  id: string
  position: [number, number, number]
  confidence?: number
}
export interface TrackingImport {
  /** Keyframe lists keyed by the scene3d track paths (`camera.position.x` ...). */
  tracks: Record<string, Keyframe[]>
  points: TrackingPoint[]
  fps?: number
  notes: string[]
}

const fin = (v: unknown, what: string): number => {
  if (typeof v !== 'number' || !Number.isFinite(v) || Math.abs(v) > TRACKING_LIMITS.maxAbs) throw new TrackingHandoffError(`${what} must be a finite number`)
  return v
}
const vec3 = (v: unknown, what: string): [number, number, number] => {
  if (!Array.isArray(v) || v.length !== 3) throw new TrackingHandoffError(`${what} must be [x, y, z]`)
  return [fin(v[0], what), fin(v[1], what), fin(v[2], what)]
}

/**
 * Parse a hand-off file. More frames than `SCENE3D_LIMITS.maxTrackKeys` is refused unless `decimate` is true, in which
 * case frames are thinned evenly (first and last kept) and the result says so in `notes` — never silently.
 */
export function parseTrackingHandoff(input: string | Uint8Array, opts: { decimate?: boolean } = {}): TrackingImport {
  const size = typeof input === 'string' ? input.length : input.length
  if (size > TRACKING_LIMITS.maxBytes) throw new TrackingHandoffError('Tracking file is larger than the import limit')
  let j: Record<string, unknown>
  try {
    j = JSON.parse(typeof input === 'string' ? input : new TextDecoder().decode(input))
  } catch {
    throw new TrackingHandoffError('Tracking file is not valid JSON')
  }
  if (!j || typeof j !== 'object' || j.schema !== TRACKING_SCHEMA) throw new TrackingHandoffError(`Not a tracking hand-off file (schema must be "${TRACKING_SCHEMA}")`)
  if (j.version !== 1) throw new TrackingHandoffError(`Unsupported tracking hand-off version ${String(j.version)} (this app reads version 1)`)
  if (j.units !== undefined && j.units !== 'metres') throw new TrackingHandoffError('Only "metres" units are supported')
  const notes: string[] = []
  const frames = j.frames
  if (!Array.isArray(frames) || frames.length === 0) throw new TrackingHandoffError('Tracking file has no frames')
  if (frames.length > TRACKING_LIMITS.maxFrames) throw new TrackingHandoffError('Tracking file has too many frames')
  let use = frames as Record<string, unknown>[]
  let prev = -Infinity
  for (const f of use) {
    if (!f || typeof f !== 'object') throw new TrackingHandoffError('Frame must be an object')
    const t = fin(f.t, 'Frame time')
    if (t < 0 || t <= prev) throw new TrackingHandoffError('Frame times must be >= 0 and strictly increasing')
    prev = t
  }
  const cap = SCENE3D_LIMITS.maxTrackKeys
  if (use.length > cap) {
    if (!opts.decimate) throw new TrackingHandoffError(`Tracking path has ${use.length} frames; a scene track holds at most ${cap}. Import with thinning enabled or reduce the path in the tracker.`)
    const keep = new Set<number>()
    for (let i = 0; i < cap; i++) keep.add(Math.round((i * (use.length - 1)) / (cap - 1)))
    notes.push(`Path thinned from ${use.length} to ${keep.size} keyframes`)
    use = use.filter((_, i) => keep.has(i))
  }
  const tracks: Record<string, Keyframe[]> = {}
  const push = (path: string, t: number, v: number): void => {
    ;(tracks[path] ??= []).push({ t, v, e: { k: 'linear' } })
  }
  let anyFov = false
  for (const f of use) {
    const t = f.t as number
    const p = vec3(f.position, 'position')
    const r = vec3(f.rotation, 'rotation')
    ;(['x', 'y', 'z'] as const).forEach((ax, i) => {
      push(`camera.position.${ax}`, t, p[i])
      push(`camera.rotation.${ax}`, t, r[i])
    })
    if (f.fovDeg !== undefined) {
      const fov = fin(f.fovDeg, 'fovDeg')
      if (fov <= 0 || fov >= 180) throw new TrackingHandoffError('fovDeg must be between 0 and 180')
      push('camera.fovDeg', t, fov)
      anyFov = true
    }
  }
  if (anyFov && tracks['camera.fovDeg'].length !== use.length) throw new TrackingHandoffError('fovDeg must be present on every frame or none')
  const points: TrackingPoint[] = []
  if (j.points !== undefined) {
    if (!Array.isArray(j.points) || j.points.length > TRACKING_LIMITS.maxPoints) throw new TrackingHandoffError('points must be a list of at most ' + TRACKING_LIMITS.maxPoints)
    const ids = new Set<string>()
    for (const p of j.points as Record<string, unknown>[]) {
      if (!p || typeof p.id !== 'string' || !p.id || p.id.length > 128 || ids.has(p.id)) throw new TrackingHandoffError('Each point needs a unique id')
      ids.add(p.id)
      const pt: TrackingPoint = { id: p.id, position: vec3(p.position, 'point position') }
      if (p.confidence !== undefined) pt.confidence = Math.min(1, Math.max(0, fin(p.confidence, 'confidence')))
      points.push(pt)
    }
  }
  const out: TrackingImport = { tracks, points, notes }
  if (j.fps !== undefined) out.fps = fin(j.fps, 'fps')
  return out
}
