/**
 * NF-3 apply: turn stored scene-detect cut times into additive project subclips and/or
 * timeline markers. Pure — no I/O, no re-encode; originals are never touched.
 */
import { cleanMarkerText, MARKER_NAME_MAX, MAX_MARKERS, newMarkerId, type Marker } from '../montage/markers'
import { createSubclip, MAX_SUBCLIPS, type Subclip } from '../montage/subclip'

const round3 = (n: number): number => Math.round(n * 1000) / 1000

/** Colour for scene-cut markers (Blue in the marker palette). */
export const SCENE_CUT_MARKER_COLOR = '#3b82f6'

export type SceneApplyMode = 'subclips' | 'markers' | 'both'

export interface ShotRange {
  in: number
  out: number
  name: string
}

/**
 * Parse cut times from op args (`cuts` as a list of numeric texts).
 * Drops non-finite / negative; returns sorted unique times.
 */
export function parseSceneCutTimes(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || !raw.length) return null
  const out: number[] = []
  const seen = new Set<number>()
  for (const x of raw) {
    const n = typeof x === 'string' ? Number(x) : typeof x === 'number' ? x : NaN
    if (!Number.isFinite(n) || n < 0) continue
    const t = round3(n)
    if (seen.has(t)) continue
    seen.add(t)
    out.push(t)
  }
  out.sort((a, b) => a - b)
  return out.length ? out : null
}

/**
 * Shot ranges between 0, cut times, and duration (exclusive of empty spans).
 * Cut times at/after duration or at 0 are ignored as boundaries.
 */
export function shotRangesFromCuts(cuts: readonly number[], duration: number): ShotRange[] {
  if (!(duration > 0) || !Number.isFinite(duration)) return []
  const max = round3(duration)
  const bounds = [0, ...cuts.map(round3).filter((t) => t > 0 && t < max), max]
  const uniq: number[] = []
  for (const t of bounds) {
    if (!uniq.length || uniq[uniq.length - 1] !== t) uniq.push(t)
  }
  const ranges: ShotRange[] = []
  for (let i = 0; i < uniq.length - 1; i++) {
    const a = uniq[i]!
    const b = uniq[i + 1]!
    if (b - a < 0.01) continue
    ranges.push({ in: a, out: b, name: `Shot ${ranges.length + 1}` })
  }
  return ranges
}

export type ApplySubclipsResult =
  | { ok: true; list: Subclip[]; added: number }
  | { ok: false; error: string }

/** Append shot-range subclips onto an existing list (additive; never replaces). */
export function applySceneSubclips(
  existing: readonly Subclip[] | undefined,
  cuts: readonly number[],
  duration: number | null
): ApplySubclipsResult {
  if (duration === null || !(duration > 0) || !Number.isFinite(duration)) {
    return { ok: false, error: 'That media item has no usable length.' }
  }
  const ranges = shotRangesFromCuts(cuts, duration)
  if (!ranges.length) return { ok: false, error: 'No shot ranges could be made from those cuts.' }
  const room = MAX_SUBCLIPS - (existing?.length ?? 0)
  if (room <= 0) return { ok: false, error: `A clip can have at most ${MAX_SUBCLIPS} subclips.` }
  let list = existing ? [...existing] : []
  let added = 0
  for (const r of ranges) {
    if (added >= room) break
    const created = createSubclip(list, { name: r.name, in: r.in, out: r.out }, duration)
    if (!created.ok) continue
    list = created.list
    added++
  }
  if (!added) return { ok: false, error: 'No new subclips could be added (ranges empty or already at the cap).' }
  return { ok: true, list, added }
}

export type ApplyMarkersResult =
  | { ok: true; list: Marker[]; added: number }
  | { ok: false; error: string }

/**
 * Append point markers at each cut time on the montage clock (source seconds applied as montage times).
 * Additive; never removes existing markers.
 */
export function applySceneMarkers(existing: readonly Marker[] | undefined, cuts: readonly number[]): ApplyMarkersResult {
  const times = [...new Set(cuts.map(round3).filter((t) => t >= 0))].sort((a, b) => a - b)
  if (!times.length) return { ok: false, error: 'No scene cuts to apply as markers.' }
  const room = MAX_MARKERS - (existing?.length ?? 0)
  if (room <= 0) return { ok: false, error: `A project can have at most ${MAX_MARKERS} markers.` }
  const list = existing ? [...existing] : []
  let added = 0
  for (const t of times) {
    if (added >= room) break
    const name = cleanMarkerText(`Cut ${added + 1}`, MARKER_NAME_MAX) || `Cut ${added + 1}`
    list.push({
      id: newMarkerId(list),
      t,
      name,
      color: SCENE_CUT_MARKER_COLOR,
      note: 'Scene cut'
    })
    added++
  }
  if (!added) return { ok: false, error: 'No new markers could be added.' }
  return { ok: true, list, added }
}

export function sceneApplyModeOk(mode: unknown): mode is SceneApplyMode {
  return mode === 'subclips' || mode === 'markers' || mode === 'both'
}
