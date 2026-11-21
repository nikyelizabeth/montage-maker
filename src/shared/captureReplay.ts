/**
 * Capture markers and the save-last-N buffer plan (CAP-markers-replay). Pure and Electron-free.
 *
 * Markers reuse the shared `Marker` model (`shared/montage/markers.ts`): one marker type, one set of limits and cleaners. Capture only
 * decides WHEN a marker lands (seconds of recorded time, pauses excluded) and what it is called by default.
 *
 * The replay ring keeps the newest `keepMs` of encoder output in whole segments. Trimming is by segment, so the kept duration is
 * between `keepMs` and `keepMs + segmentMs` ("correct within one segment"). A byte budget can force an earlier trim; that is reported
 * as `truncated` rather than hidden, and the newest data always wins.
 */
import { MARKER_COLORS, MARKER_DEFAULT_COLOR, MARKER_NAME_MAX, MAX_MARKERS, cleanMarkerText, markerHex, newMarkerId, type Marker } from './montage/markers'

export const REPLAY_DEFAULT_SECONDS = 30
export const REPLAY_MIN_SECONDS = 5
export const REPLAY_MAX_SECONDS = 600
export const REPLAY_SEGMENT_SECONDS = 5
/** Default disk budget for the ring (encoder output is small; this is a ceiling, shown to the person). */
export const REPLAY_DEFAULT_MAX_BYTES = 512 * 1024 * 1024

export function clampReplaySeconds(n: unknown): number {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : REPLAY_DEFAULT_SECONDS
  return Math.min(REPLAY_MAX_SECONDS, Math.max(REPLAY_MIN_SECONDS, v))
}

/**
 * Adds a marker at `tSec` (recorded seconds). Never throws: returns the unchanged list plus a notice when the list is full.
 * Name and colour are cleaned with the shared helpers; an empty name becomes "Marker N".
 */
export function addCaptureMarker(list: readonly Marker[], tSec: number, opts: { name?: string; color?: string } = {}): { markers: Marker[]; added: Marker | null; notice: string | null } {
  if (list.length >= MAX_MARKERS) return { markers: [...list], added: null, notice: `A recording holds up to ${MAX_MARKERS} markers.` }
  const t = Number.isFinite(tSec) && tSec > 0 ? Math.round(tSec * 1000) / 1000 : 0
  const name = cleanMarkerText(opts.name, MARKER_NAME_MAX) || `Marker ${list.length + 1}`
  const color = markerHex(opts.color) ? opts.color.toLowerCase() : (MARKER_COLORS[list.length % MARKER_COLORS.length] ?? MARKER_DEFAULT_COLOR)
  const added: Marker = { id: newMarkerId(list), t, name, color }
  return { markers: [...list, added], added, notice: null }
}

export interface RingSegmentInfo { startMs: number; endMs: number; bytes: number }

export interface RingTrim {
  /** How many of the oldest segments to delete. */
  drop: number
  /** True when the byte budget (not the time window) forced a drop, so less than `keepMs` is kept. */
  truncated: boolean
}

/**
 * Decides how many oldest segments to drop. `segments` is oldest-first and includes the segment being written.
 * Time rule: drop the oldest while the remaining segments still span at least `keepMs`.
 * Budget rule: drop the oldest while total bytes exceed `maxBytes`, but never the newest segment.
 */
export function trimRing(segments: readonly RingSegmentInfo[], keepMs: number, maxBytes: number): RingTrim {
  let drop = 0
  const newestEnd = segments.length ? segments[segments.length - 1]!.endMs : 0
  while (drop < segments.length - 1 && newestEnd - segments[drop + 1]!.startMs >= keepMs) drop++
  let truncated = false
  let total = 0
  for (let i = drop; i < segments.length; i++) total += segments[i]!.bytes
  while (total > maxBytes && drop < segments.length - 1) {
    total -= segments[drop]!.bytes
    drop++
    truncated = true
  }
  return { drop, truncated }
}

export interface ReplayStatus {
  enabled: boolean
  keepSeconds: number
  /** Duration currently held, in seconds. */
  heldSeconds: number
  heldBytes: number
  maxBytes: number
  /** The disk budget forced the ring to keep less than requested. */
  truncated: boolean
  notice: string | null
}

export const replayOff = (): ReplayStatus => ({ enabled: false, keepSeconds: REPLAY_DEFAULT_SECONDS, heldSeconds: 0, heldBytes: 0, maxBytes: REPLAY_DEFAULT_MAX_BYTES, truncated: false, notice: null })
