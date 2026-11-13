/**
 * Beat mapping (Labs, 1.6.13 work-ahead): build a step tempo map from bar-downbeat
 * markers so free-time audio stays at absolute sample positions while the musical
 * grid (and musically anchored MIDI/loops) conforms to the performance.
 *
 * Control plane only — pure TypeScript, no I/O, never on the audio thread.
 * Prefers AnalysisData.beats / onsets when callers supply them; does not invent beats.
 * Arrangement-ruler wiring and project apply are a later lane A task.
 */
import {
  MAX_BPM,
  MAX_TEMPO_EVENTS,
  MIN_BPM,
  TICKS_PER_QUARTER,
  TempoMap,
  type SigEvent,
  type TempoEvent
} from './timebase'
import type { AnalysisData } from './analysis'

/** Labs gate id (must match LABS_FLAGS). */
export const BEAT_MAPPING_LABS_ID = 'labs.beatMapping' as const

/** Cap so a corrupt marker list cannot allocate without bound. */
export const MAX_BEAT_MARKERS = 4096

/** Bar downbeat the user (or a suggestion) places on the timeline. */
export interface BeatMarker {
  id: string
  /** Absolute project sample of this downbeat (audio stays here). */
  sample: number
  /** 1-based bar number this sample should be. */
  bar: number
}

export interface BeatMapSig {
  num: number
  den: number
}

export interface BeatMapBuildOk {
  ok: true
  tempo: TempoEvent[]
  /** Ticks per bar under the given signature (constant meter for Phase 1). */
  ticksPerBar: number
}

export interface BeatMapBuildErr {
  ok: false
  reason: string
}

export type BeatMapBuildResult = BeatMapBuildOk | BeatMapBuildErr

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/
const VALID_DEN = new Set([1, 2, 4, 8, 16, 32])

function isInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isSafeInteger(n)
}

export function ticksPerBarFor(sig: BeatMapSig): number {
  return (sig.num * 4 * TICKS_PER_QUARTER) / sig.den
}

export function barStartTick(bar: number, sig: BeatMapSig): number {
  return (bar - 1) * ticksPerBarFor(sig)
}

/** Sorted copy; invalid entries dropped. Caps at MAX_BEAT_MARKERS. */
export function sanitizeBeatMarkers(raw: readonly BeatMarker[]): BeatMarker[] {
  const out: BeatMarker[] = []
  const seen = new Set<string>()
  for (const m of raw) {
    if (!m || typeof m !== 'object') continue
    if (typeof m.id !== 'string' || !ID_RE.test(m.id) || seen.has(m.id)) continue
    if (!isInt(m.sample) || m.sample < 0) continue
    if (!isInt(m.bar) || m.bar < 1) continue
    seen.add(m.id)
    out.push({ id: m.id, sample: m.sample, bar: m.bar })
    if (out.length >= MAX_BEAT_MARKERS) break
  }
  return out.sort((a, b) => a.sample - b.sample || a.bar - b.bar)
}

/**
 * Step tempo between consecutive bar markers so each marker's sample is the start
 * of its bar under a constant time signature. Audio (absolute samples) stays put;
 * musical ticks between markers stretch or compress to match.
 *
 * Requires: at least two markers; strictly increasing samples and bars; bar 1 may
 * only sit at sample 0 (TempoMap: tick 0 ≡ sample 0 ≡ bar 1). A first marker at
 * bar > 1 adds a leading tempo from sample 0 / bar 1.
 */
export function buildTempoMapFromMarkers(
  markersIn: readonly BeatMarker[],
  sampleRate: number,
  sig: BeatMapSig = { num: 4, den: 4 }
): BeatMapBuildResult {
  if (!isInt(sampleRate) || sampleRate < 1) return { ok: false, reason: 'sample rate is invalid' }
  if (!isInt(sig.num) || sig.num < 1 || sig.num > 64 || !VALID_DEN.has(sig.den)) {
    return { ok: false, reason: 'time signature is invalid' }
  }
  const markers = sanitizeBeatMarkers(markersIn)
  if (markers.length < 2) return { ok: false, reason: 'need at least two bar markers' }

  for (let i = 1; i < markers.length; i++) {
    if (markers[i]!.sample <= markers[i - 1]!.sample) {
      return { ok: false, reason: 'marker samples must be strictly increasing' }
    }
    if (markers[i]!.bar <= markers[i - 1]!.bar) {
      return { ok: false, reason: 'marker bars must be strictly increasing' }
    }
  }

  const first = markers[0]!
  if (first.bar === 1 && first.sample !== 0) {
    return { ok: false, reason: 'bar 1 must be at sample 0 (project origin)' }
  }
  if (first.bar > 1 && first.sample === 0) {
    return { ok: false, reason: 'a marker at sample 0 must be bar 1' }
  }

  const tpb = ticksPerBarFor(sig)
  const tempo: TempoEvent[] = []

  const pushSeg = (fromBar: number, fromSample: number, toBar: number, toSample: number): string | null => {
    const dTicks = (toBar - fromBar) * tpb
    const dSamples = toSample - fromSample
    if (dTicks <= 0 || dSamples <= 0) return 'marker span is empty'
    const quarters = dTicks / TICKS_PER_QUARTER
    const bpm = (quarters * 60 * sampleRate) / dSamples
    if (!Number.isFinite(bpm) || bpm < MIN_BPM || bpm > MAX_BPM) {
      return `tempo ${bpm.toFixed(2)} bpm is out of range (${MIN_BPM}–${MAX_BPM})`
    }
    const tick = barStartTick(fromBar, sig)
    const last = tempo[tempo.length - 1]
    if (last && last.tick === tick) {
      last.bpm = bpm
    } else {
      tempo.push({ tick, bpm })
    }
    return null
  }

  // Leading segment: sample 0 / bar 1 → first marker when first bar > 1.
  if (first.bar > 1) {
    const err = pushSeg(1, 0, first.bar, first.sample)
    if (err) return { ok: false, reason: err }
  }

  for (let i = 0; i < markers.length - 1; i++) {
    const a = markers[i]!
    const b = markers[i + 1]!
    const err = pushSeg(a.bar, a.sample, b.bar, b.sample)
    if (err) return { ok: false, reason: err }
  }

  // Ensure tick 0 exists (TempoMap requires it).
  if (!tempo.length || tempo[0]!.tick !== 0) {
    const bpm0 = tempo[0]?.bpm ?? 120
    tempo.unshift({ tick: 0, bpm: bpm0 })
  }

  if (tempo.length > MAX_TEMPO_EVENTS) {
    return { ok: false, reason: `more than ${MAX_TEMPO_EVENTS} tempo events` }
  }

  // Validate by constructing a TempoMap and checking each marker lands on its bar.
  const sigEvents: SigEvent[] = [{ bar: 1, num: sig.num, den: sig.den }]
  let map: TempoMap
  try {
    map = new TempoMap({ tempo, sig: sigEvents }, sampleRate)
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'tempo map refused' }
  }
  for (const m of markers) {
    const want = map.bbtToSamples({ bar: m.bar, beat: 1, tick: 0, subTick: 0 })
    if (Math.abs(want - m.sample) > 1) {
      return {
        ok: false,
        reason: `marker bar ${m.bar} would land at sample ${want}, not ${m.sample}`
      }
    }
  }

  return { ok: true, tempo, ticksPerBar: tpb }
}

/**
 * Prefer analysis beats; fall back to onsets. Never invents when both are absent.
 * Suggestions are every `barsPerMarker` bars starting at bar 1 @ sample 0 when a
 * near-zero event exists, else from the first event as bar 1 (caller must still
 * satisfy buildTempoMapFromMarkers rules — bar 1 @ 0 is seeded when the first
 * event is within 1 sample of 0).
 */
export function suggestMarkersFromAnalysis(
  data: Pick<AnalysisData, 'beats' | 'onsets'> | null | undefined,
  opts?: { barsPerMarker?: number; beatsPerBar?: number; idPrefix?: string }
): BeatMarker[] {
  const events = data?.beats?.length ? data.beats : data?.onsets
  if (!events?.length) return []
  const beatsPerBar = Math.max(1, Math.floor(opts?.beatsPerBar ?? 4))
  const barsPerMarker = Math.max(1, Math.floor(opts?.barsPerMarker ?? 1))
  const prefix = opts?.idPrefix ?? 'bm'
  const downbeats: number[] = []
  for (let i = 0; i < events.length; i += beatsPerBar) {
    const s = Math.round(events[i]!)
    if (s < 0 || !Number.isFinite(s)) continue
    downbeats.push(s)
  }
  if (!downbeats.length) return []

  const out: BeatMarker[] = []
  let bar = 1
  let start = 0
  if (downbeats[0]! <= 1) {
    out.push({ id: `${prefix}-b1`, sample: 0, bar: 1 })
    start = 1
    bar = 1 + barsPerMarker
  }
  for (let i = start; i < downbeats.length; i += barsPerMarker) {
    const sample = downbeats[i]!
    if (out.length && sample <= out[out.length - 1]!.sample) continue
    out.push({ id: `${prefix}-b${bar}`, sample, bar })
    bar += barsPerMarker
    if (out.length >= MAX_BEAT_MARKERS) break
  }
  return sanitizeBeatMarkers(out)
}

/** One undoable marker edit at the model layer: add, or replace if id exists. */
export function upsertBeatMarker(markers: readonly BeatMarker[], marker: BeatMarker): BeatMarker[] {
  const rest = markers.filter((m) => m.id !== marker.id)
  return sanitizeBeatMarkers([...rest, marker])
}

export function removeBeatMarker(markers: readonly BeatMarker[], id: string): BeatMarker[] {
  return sanitizeBeatMarkers(markers.filter((m) => m.id !== id))
}

/** Move a marker's sample (bar unchanged). Returns the previous list when id is missing. */
export function moveBeatMarker(markers: readonly BeatMarker[], id: string, sample: number): BeatMarker[] {
  const cur = markers.find((m) => m.id === id)
  if (!cur) return sanitizeBeatMarkers(markers)
  return upsertBeatMarker(markers, { ...cur, sample: Math.round(sample) })
}

/**
 * How far each marker's bar start sits from its sample under a candidate tempo map.
 * Used by the panel preview; empty when the map cannot be built.
 */
export function markerAlignmentErrors(
  markers: readonly BeatMarker[],
  tempo: readonly TempoEvent[],
  sampleRate: number,
  sig: BeatMapSig = { num: 4, den: 4 }
): { id: string; sample: number; landed: number; delta: number }[] {
  const cleaned = sanitizeBeatMarkers(markers)
  if (!cleaned.length || !tempo.length) return []
  let map: TempoMap
  try {
    map = new TempoMap({ tempo: [...tempo], sig: [{ bar: 1, num: sig.num, den: sig.den }] }, sampleRate)
  } catch {
    return []
  }
  return cleaned.map((m) => {
    const landed = map.bbtToSamples({ bar: m.bar, beat: 1, tick: 0, subTick: 0 })
    return { id: m.id, sample: m.sample, landed, delta: landed - m.sample }
  })
}
