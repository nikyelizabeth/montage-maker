/**
 * Surround panner (R12b): pannable layouts, the gain law, automation parameters and the stereo gate. Pure data and
 * arithmetic: no audio thread, no UI, no I/O. The native kernel and the engine wiring follow this reference.
 *
 * Layouts. A panner feeds one of the surround bus formats of busFormat.ts: LCR, 5.1, 7.1, 7.1.4. Mono and stereo buses have no
 * panner: they keep the existing stereo pan and pan law, untouched (`surroundPanApplies`). Speakers sit at the usual nominal
 * angles (azimuth in degrees, 0 = front, positive = left, as in channelLayout.ts): L/R ±30, C 0, Ls/Rs ±110, Lss/Rss ±90,
 * Lrs/Rrs ±150, heights Ltf/Rtf ±45 and Ltb/Rtb ±135 at 45° elevation. LFE is not on a ring; it gets only the LFE send.
 *
 * Gain law (per source channel, every gain linear):
 *  1. Ring panning: the speakers of a ring (ear level or height) are sorted by azimuth; the source sits between the two
 *     neighbouring speakers around it and gets cos/sin of the angular fraction between them (constant power, sum of squares 1).
 *     A ring that does not surround the listener (LCR) still wraps: a source behind pans between the outermost pair.
 *  2. Elevation 0..90° moves power from the ear ring to the height ring by cos/sin of elevation (constant power). Layouts without
 *     a height ring ignore elevation.
 *  3. Spread 0..1 blends each ring's point gains with an even spread over that ring: g = sqrt((1-s)·p² + s·w²/N), power stays 1.
 *  4. LFE send 0..1 is added on the LFE channel as is (not part of the power sum, no bass management).
 *  5. A stereo source pans its left input at azimuth + width/2 and its right input at azimuth - width/2.
 * This is classic pairwise amplitude panning; it is not an object renderer and has no brand-specific layout behind it.
 *
 * Project data goes through `parseSurroundPan` (throws `SurroundPanError`). `planSpatialProcessing` decides per project whether
 * any spatial processing runs; a stereo or mono master never runs it, whatever panner data the tracks carry (data is kept).
 */

import { busFormatLayout, type BusFormatId } from './busFormat'
import type { SpeakerRole } from './channelLayout'

export class SurroundPanError extends Error {}

/** Bus formats a panner can feed, in menu order. */
export const SURROUND_PAN_FORMATS = ['lcr', '5.1', '7.1', '7.1.4'] as const satisfies readonly BusFormatId[]
export type SurroundPanFormat = typeof SURROUND_PAN_FORMATS[number]

/** Nominal speaker angles in degrees (positive azimuth = left). Roles missing here are not on a ring (LFE). */
const POSITION: Partial<Record<SpeakerRole, { az: number; el: number }>> = {
  L: { az: 30, el: 0 }, R: { az: -30, el: 0 }, C: { az: 0, el: 0 },
  Ls: { az: 110, el: 0 }, Rs: { az: -110, el: 0 },
  Lss: { az: 90, el: 0 }, Rss: { az: -90, el: 0 },
  Lrs: { az: 150, el: 0 }, Rrs: { az: -150, el: 0 },
  Ltf: { az: 45, el: 45 }, Rtf: { az: -45, el: 45 },
  Ltb: { az: 135, el: 45 }, Rtb: { az: -135, el: 45 },
}

export interface RingSpeaker { index: number; role: SpeakerRole; azimuth: number }

/** A layout as the panner sees it. Rings are sorted by ascending azimuth; `lfe` is the LFE channel index or -1. */
export interface SurroundPannerLayout {
  format: SurroundPanFormat
  channelCount: number
  ear: RingSpeaker[]
  height: RingSpeaker[]
  heightElevation: number
  lfe: number
}

export function isSurroundPanFormat(f: unknown): f is SurroundPanFormat {
  return typeof f === 'string' && (SURROUND_PAN_FORMATS as readonly string[]).includes(f)
}

/** True when a bus of this format gets the surround panner. Mono, stereo and an unset format keep the stereo path. */
export function surroundPanApplies(format: BusFormatId | undefined): format is SurroundPanFormat {
  return isSurroundPanFormat(format)
}

const layoutCache = new Map<SurroundPanFormat, SurroundPannerLayout>()

/** The panner view of a surround bus format (registry built from busFormat.ts; cached, do not mutate). */
export function surroundPannerLayout(format: SurroundPanFormat): SurroundPannerLayout {
  if (!isSurroundPanFormat(format)) throw new SurroundPanError(`no surround panner for format ${String(format)}`)
  const hit = layoutCache.get(format)
  if (hit) return hit
  const layout = busFormatLayout(format)
  const ear: RingSpeaker[] = []
  const height: RingSpeaker[] = []
  let lfe = -1
  let heightElevation = 0
  layout.channels.forEach((c, index) => {
    if (c.kind !== 'speaker') return
    if (c.role === 'LFE') { lfe = index; return }
    const p = POSITION[c.role]
    if (!p) throw new SurroundPanError(`speaker ${c.role} has no panner position`)
    if (p.el > 0) { height.push({ index, role: c.role, azimuth: p.az }); heightElevation = p.el } else ear.push({ index, role: c.role, azimuth: p.az })
  })
  const byAz = (a: RingSpeaker, b: RingSpeaker): number => a.azimuth - b.azimuth
  ear.sort(byAz)
  height.sort(byAz)
  const out: SurroundPannerLayout = { format, channelCount: layout.channels.length, ear, height, heightElevation, lfe }
  layoutCache.set(format, out)
  return out
}

// ---------- state ----------

/** Panner settings of one track. Every field has a default; stored values are always in range. */
export interface SurroundPan {
  /** Degrees -180..180, 0 = front, positive = left. */
  azimuth: number
  /** Degrees 0..90, 0 = ear level. */
  elevation: number
  /** 0..1, 0 = a point source, 1 = even over the ring. */
  spread: number
  /** Degrees 0..180 between the left and right input of a stereo source (60 = the L/R speaker pair). Mono sources ignore it. */
  width: number
  /** Linear 0..1 send to the LFE channel. */
  lfe: number
}

export const SURROUND_PAN_PARAMS = ['azimuth', 'elevation', 'spread', 'width', 'lfe'] as const
export type SurroundPanParam = typeof SURROUND_PAN_PARAMS[number]

export const SURROUND_PAN_RANGES: Readonly<Record<SurroundPanParam, { min: number; max: number }>> = {
  azimuth: { min: -180, max: 180 },
  elevation: { min: 0, max: 90 },
  spread: { min: 0, max: 1 },
  width: { min: 0, max: 180 },
  lfe: { min: 0, max: 1 },
}

export const DEFAULT_SURROUND_PAN: Readonly<SurroundPan> = Object.freeze({ azimuth: 0, elevation: 0, spread: 0, width: 60, lfe: 0 })

/** Validates untrusted panner data (project file, IPC). Missing fields take the default; unknown fields are rejected. */
export function parseSurroundPan(value: unknown): SurroundPan {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new SurroundPanError('surround pan: expected an object')
  const o = value as Record<string, unknown>
  for (const k of Object.keys(o)) if (!(SURROUND_PAN_PARAMS as readonly string[]).includes(k)) throw new SurroundPanError(`surround pan: unknown field ${k}`)
  const out: SurroundPan = { ...DEFAULT_SURROUND_PAN }
  for (const p of SURROUND_PAN_PARAMS) {
    const v = o[p]
    if (v === undefined) continue
    const r = SURROUND_PAN_RANGES[p]
    if (typeof v !== 'number' || !Number.isFinite(v) || v < r.min || v > r.max) throw new SurroundPanError(`surround pan: ${p} must be a number in ${r.min}..${r.max}`)
    out[p] = v
  }
  return out
}

// ---------- automation (normalised lanes, like effect parameters) ----------

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

/** Parameter value -> lane value 0..1. */
export function surroundPanToNorm(p: SurroundPanParam, v: number): number {
  const r = SURROUND_PAN_RANGES[p]
  return clamp01((v - r.min) / (r.max - r.min))
}

/** Lane value 0..1 -> parameter value (clamped; NaN reads as 0). */
export function surroundPanFromNorm(p: SurroundPanParam, n: number): number {
  const r = SURROUND_PAN_RANGES[p]
  return r.min + (r.max - r.min) * clamp01(Number.isFinite(n) ? n : 0)
}

/**
 * The settings in effect at one moment: `base` with every automated parameter replaced by its lane value (0..1). Azimuth lanes
 * interpolate linearly in degrees, so a move from 170 to -170 sweeps through the front; draw it through ±180 to go behind.
 */
export function surroundPanWithLanes(base: SurroundPan, lanes: Partial<Record<SurroundPanParam, number>>): SurroundPan {
  const out: SurroundPan = { ...base }
  for (const p of SURROUND_PAN_PARAMS) {
    const n = lanes[p]
    if (n !== undefined) out[p] = surroundPanFromNorm(p, n)
  }
  return out
}

// ---------- gain law ----------

const DEG = Math.PI / 180

/** Wraps degrees to [0, 360). */
function wrap360(d: number): number {
  const x = d % 360
  return x < 0 ? x + 360 : x
}

/** Constant-power gains of a point source at `azimuth` on one ring, added (scaled by `w`) into `out`. */
function ringPoint(ring: readonly RingSpeaker[], azimuth: number, w: number, out: Float64Array): void {
  const n = ring.length
  if (n === 0 || w === 0) return
  if (n === 1) { out[ring[0].index] += w; return }
  // Find the arc [a, b] (ascending azimuth, wrapping from the last speaker to the first) that holds the source.
  for (let i = 0; i < n; i++) {
    const a = ring[i]
    const b = ring[(i + 1) % n]
    const arc = i === n - 1 ? wrap360(b.azimuth - a.azimuth) || 360 : b.azimuth - a.azimuth
    const off = wrap360(azimuth - a.azimuth)
    if (off <= arc) {
      const t = arc === 0 ? 0 : off / arc
      out[a.index] += w * Math.cos(t * Math.PI / 2)
      out[b.index] += w * Math.sin(t * Math.PI / 2)
      return
    }
  }
}

/** Point gains for one source direction, then spread per ring. Writes squared-power-correct gains into `out` (non-LFE only). */
function sourceGains(L: SurroundPannerLayout, azimuth: number, pan: SurroundPan, out: Float64Array): void {
  const point = new Float64Array(L.channelCount)
  const hasHeight = L.height.length > 0
  const hw = hasHeight ? Math.sin(pan.elevation / 90 * Math.PI / 2) : 0
  const ew = hasHeight ? Math.cos(pan.elevation / 90 * Math.PI / 2) : 1
  ringPoint(L.ear, azimuth, ew, point)
  ringPoint(L.height, azimuth, hw, point)
  const s = pan.spread
  const spreadRing = (ring: readonly RingSpeaker[], w: number): void => {
    const even = ring.length > 0 ? (w * w) / ring.length : 0
    for (const sp of ring) out[sp.index] = Math.sqrt((1 - s) * point[sp.index] * point[sp.index] + s * even)
  }
  spreadRing(L.ear, ew)
  spreadRing(L.height, hw)
}

/**
 * Dense pan matrix for `sourceCount` (1 or 2) input channels into a surround format. `gains[to * sourceCount + from]`,
 * destination-major like `BusConversion`, so the native kernel and `applySurroundPan` read one row per output channel.
 */
export interface SurroundPanMatrix {
  format: SurroundPanFormat
  sourceCount: 1 | 2
  destCount: number
  gains: Float64Array
}

export function surroundPanMatrix(format: SurroundPanFormat, pan: SurroundPan, sourceCount: 1 | 2): SurroundPanMatrix {
  if (sourceCount !== 1 && sourceCount !== 2) throw new SurroundPanError('surround pan: a source has 1 or 2 channels')
  const L = surroundPannerLayout(format)
  const gains = new Float64Array(L.channelCount * sourceCount)
  const col = new Float64Array(L.channelCount)
  for (let from = 0; from < sourceCount; from++) {
    col.fill(0)
    const az = sourceCount === 1 ? pan.azimuth : pan.azimuth + (from === 0 ? 1 : -1) * pan.width / 2
    sourceGains(L, az, pan, col)
    // A stereo pair shares the LFE send so a centred stereo source sends the same level as a mono one.
    if (L.lfe >= 0) col[L.lfe] = pan.lfe / sourceCount
    for (let to = 0; to < L.channelCount; to++) gains[to * sourceCount + from] = col[to]
  }
  return { format, sourceCount, destCount: L.channelCount, gains }
}

/** Reference application to planar buffers (tests and offline paths, not the audio thread). Source buffers are never written. */
export function applySurroundPan(m: SurroundPanMatrix, source: ReadonlyArray<ArrayLike<number>>): Float32Array[] {
  if (source.length !== m.sourceCount) throw new SurroundPanError(`expected ${m.sourceCount} source channels, got ${source.length}`)
  const n = source[0].length
  for (const ch of source) if (ch.length !== n) throw new SurroundPanError('source channels differ in length')
  const out: Float32Array[] = []
  for (let to = 0; to < m.destCount; to++) {
    const row = new Float32Array(n)
    for (let from = 0; from < m.sourceCount; from++) {
      const g = m.gains[to * m.sourceCount + from]
      if (g === 0) continue
      const ch = source[from]
      for (let i = 0; i < n; i++) row[i] += g * ch[i]
    }
    out.push(row)
  }
  return out
}

// ---------- the stereo gate ----------

export interface SpatialTrackInput { id: string; channels: 1 | 2; surroundPan?: unknown }

export type SpatialPlan =
  | { spatial: false }
  | { spatial: true; format: SurroundPanFormat; matrices: Map<string, SurroundPanMatrix>; invalid: string[] }

/**
 * Whether a project runs spatial processing, and the per-track pan matrices when it does. A project whose master bus is mono,
 * stereo or unset returns `{ spatial: false }` without reading any track's panner data: the stereo path stays exactly as before.
 * On a surround master, a track with missing panner data gets the default (front centre); invalid data also gets the default
 * and its id is listed in `invalid` so the UI can say so. Stored data is never rewritten here.
 */
export function planSpatialProcessing(masterFormat: BusFormatId | undefined, tracks: readonly SpatialTrackInput[]): SpatialPlan {
  if (!surroundPanApplies(masterFormat)) return { spatial: false }
  const matrices = new Map<string, SurroundPanMatrix>()
  const invalid: string[] = []
  for (const t of tracks) {
    let pan: SurroundPan = DEFAULT_SURROUND_PAN
    if (t.surroundPan !== undefined) {
      try { pan = parseSurroundPan(t.surroundPan) } catch { invalid.push(t.id) }
    }
    matrices.set(t.id, surroundPanMatrix(masterFormat, pan, t.channels))
  }
  return { spatial: true, format: masterFormat, matrices, invalid }
}
