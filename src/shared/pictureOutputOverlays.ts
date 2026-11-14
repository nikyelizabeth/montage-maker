/**
 * Picture output overlays + calibration (Phase 1a, design §3.3 / §5).
 * Pure: burn-in labels, safe areas, marker streamers/punches, offset ms↔frames, prefs, calibrator schedule.
 * Hit-point depth waits for MS-9; this module uses generic music markers (sample positions) only.
 */
import type { Marker } from './montage/markers'
import {
  FPS,
  TempoMap,
  framesToSamples,
  framesToTimecode,
  samplesToFrames,
  samplesToTimecode,
  secondsToSamples,
  type Bbt,
  type Fps,
  type SigEvent,
  type TempoEvent
} from './music/timebase'
import type { PictureOutputClock } from './pictureOutputTypes'

/** Film gauge for feet+frames. Only 35mm 4-perf is supported in Phase 1. */
export const FILM_GAUGES = ['35mm-4perf'] as const
export type FilmGauge = (typeof FILM_GAUGES)[number]
/** Unsupported gauges stay listed so UI/docs can say why they are off. */
export const UNSUPPORTED_FILM_GAUGES = ['16mm', '35mm-3perf', '65mm'] as const

/** Academy/SMPTE 35mm 4-perf: 16 frames per foot. */
export const FRAMES_PER_FOOT_35MM_4PERF = 16

export interface PictureOverlayPrefs {
  timecode: boolean
  barsBeats: boolean
  feetFrames: boolean
  filmGauge: FilmGauge
  safeAction: boolean
  safeTitle: boolean
  streamers: boolean
  punches: boolean
}

export const DEFAULT_OVERLAY_PREFS: PictureOverlayPrefs = {
  timecode: true,
  barsBeats: false,
  feetFrames: false,
  filmGauge: '35mm-4perf',
  safeAction: false,
  safeTitle: false,
  streamers: false,
  punches: false
}

/** Per-profile picture output prefs (app storage; never in a project). */
export interface PictureOutputPrefs {
  /** A/V offset in milliseconds. Positive = picture late vs sound → show earlier frame. */
  offsetMs: number
  overlays: PictureOverlayPrefs
  /** Last photometric (or synthetic) measurement per display id, ms. */
  lastMeasurementMs: Record<string, number>
}

export const DEFAULT_PICTURE_OUTPUT_PREFS: PictureOutputPrefs = {
  offsetMs: 0,
  overlays: { ...DEFAULT_OVERLAY_PREFS },
  lastMeasurementMs: {}
}

export const PICTURE_OFFSET_MS_LIMITS = [-2000, 2000] as const
/** Streamer lead-in before a marker (seconds). */
export const STREAMER_LEAD_SEC = 2
/** Punch visible window around the marker (seconds). */
export const PUNCH_WINDOW_SEC = 1 / 12 // ~1 frame at 12 fps floor; drawn for ~83 ms

export interface OverlayMarker {
  id: string
  /** Absolute sample on the music timeline. */
  sample: number
  name?: string
}

export interface OverlayTempo {
  sampleRate: number
  tempo: TempoEvent[]
  sig: SigEvent[]
}

export interface SafeAreaBox {
  /** Inset as fraction of width/height from each edge (0.05 = 90% action safe). */
  inset: number
  kind: 'action' | 'title'
}

export interface StreamerState {
  markerId: string
  /** 1 at lead start → 0 at marker hit. */
  progress: number
  name: string
}

export interface PunchState {
  markerId: string
  name: string
}

export interface OverlayBurnIn {
  timecode: string | null
  barsBeats: string | null
  feetFrames: string | null
  safe: SafeAreaBox[]
  streamers: StreamerState[]
  punches: PunchState[]
  /** True for the single flash frame of the calibrator. */
  flash: boolean
}

export interface CalibratorSchedule {
  /** Sample at which the flash/beep fires (audio-master). */
  flashSample: number
  /** Optional repeats every N samples (0 = once). */
  repeatSamples: number
}

const plain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const finite = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi

/** Format BBT as bar|beat|tick (transport-style). */
export function formatBbt(b: Bbt): string {
  return `${b.bar}|${b.beat}|${b.tick}`
}

/**
 * Feet+frames for a frame index. Gauge `35mm-4perf` only (16 frames/foot).
 * Returns null for unsupported gauges so callers can show an explicit message.
 */
export function framesToFeetFrames(frame: number, gauge: FilmGauge | string): string | null {
  if (gauge !== '35mm-4perf') return null
  if (!Number.isSafeInteger(frame) || frame < 0) return null
  const feet = Math.floor(frame / FRAMES_PER_FOOT_35MM_4PERF)
  const ff = frame % FRAMES_PER_FOOT_35MM_4PERF
  return `${String(feet).padStart(4, '0')}+${String(ff).padStart(2, '0')}`
}

/** Action safe ≈ 90% (5% inset); title safe ≈ 80% (10% inset). */
export function safeAreaBoxes(prefs: Pick<PictureOverlayPrefs, 'safeAction' | 'safeTitle'>): SafeAreaBox[] {
  const out: SafeAreaBox[] = []
  if (prefs.safeAction) out.push({ inset: 0.05, kind: 'action' })
  if (prefs.safeTitle) out.push({ inset: 0.1, kind: 'title' })
  return out
}

/** Offset milliseconds → samples (nearest). */
export function offsetMsToSamples(ms: number, sampleRate: number): number {
  if (!Number.isFinite(ms) || !Number.isFinite(sampleRate) || sampleRate <= 0) return 0
  return Math.round((ms / 1000) * sampleRate)
}

/** Samples → milliseconds (display). */
export function offsetSamplesToMs(samples: number, sampleRate: number): number {
  if (!Number.isFinite(samples) || !Number.isFinite(sampleRate) || sampleRate <= 0) return 0
  return (samples / sampleRate) * 1000
}

/** Linked ms ↔ frames via fps (floor frames for display; samples are truth for the clock). */
export function offsetMsToFrames(ms: number, sampleRate: number, fps: Fps): number {
  return samplesToFrames(Math.max(0, offsetMsToSamples(ms, sampleRate)), sampleRate, fps)
}

export function offsetFramesToMs(frames: number, sampleRate: number, fps: Fps): number {
  if (!Number.isSafeInteger(frames)) return 0
  const signed = frames < 0
  const abs = Math.abs(frames)
  const samples = framesToSamples(abs, sampleRate, fps)
  const ms = offsetSamplesToMs(samples, sampleRate)
  return signed ? -ms : ms
}

/** Music markers (sample) → overlay markers. */
export function musicMarkersToOverlay(list: readonly { id: string; sample: number; name?: string }[] | undefined): OverlayMarker[] {
  if (!list?.length) return []
  return list
    .filter((m) => typeof m.id === 'string' && Number.isSafeInteger(m.sample) && m.sample >= 0)
    .map((m) => ({ id: m.id, sample: m.sample, name: m.name }))
}

/** Montage markers (seconds) → overlay markers at a sample rate. */
export function montageMarkersToOverlay(list: readonly Marker[] | undefined, sampleRate: number): OverlayMarker[] {
  if (!list?.length || sampleRate <= 0) return []
  return list.map((m) => ({
    id: m.id,
    sample: secondsToSamples(Math.max(0, m.t), sampleRate),
    name: m.name
  }))
}

export function streamersAt(
  sample: number,
  sampleRate: number,
  markers: readonly OverlayMarker[],
  leadSec = STREAMER_LEAD_SEC
): StreamerState[] {
  if (sampleRate <= 0 || leadSec <= 0) return []
  const lead = Math.round(leadSec * sampleRate)
  const out: StreamerState[] = []
  for (const m of markers) {
    const start = m.sample - lead
    if (sample >= start && sample < m.sample) {
      const progress = 1 - (sample - start) / lead
      out.push({ markerId: m.id, progress: Math.max(0, Math.min(1, progress)), name: m.name ?? 'Marker' })
    }
  }
  return out
}

export function punchesAt(
  sample: number,
  sampleRate: number,
  markers: readonly OverlayMarker[],
  windowSec = PUNCH_WINDOW_SEC
): PunchState[] {
  if (sampleRate <= 0 || windowSec <= 0) return []
  const half = Math.round((windowSec * sampleRate) / 2)
  const out: PunchState[] = []
  for (const m of markers) {
    if (Math.abs(sample - m.sample) <= half) out.push({ markerId: m.id, name: m.name ?? 'Marker' })
  }
  return out
}

/** True when the calibrator flash should paint for this clock sample (one frame around flashSample). */
export function calibratorFlashActive(
  sample: number,
  sampleRate: number,
  fps: Fps,
  schedule: CalibratorSchedule | null | undefined
): boolean {
  if (!schedule || !Number.isSafeInteger(schedule.flashSample)) return false
  const frame = samplesToFrames(Math.max(0, sample), sampleRate, fps)
  const targets = [schedule.flashSample]
  if (schedule.repeatSamples > 0) {
    // Cap repeats considered near `sample` (±2 periods) so this stays O(1).
    const period = schedule.repeatSamples
    const k0 = Math.floor((sample - schedule.flashSample) / period) - 1
    for (let k = k0; k <= k0 + 3; k++) {
      if (k < 0) continue
      targets.push(schedule.flashSample + k * period)
    }
  }
  for (const s0 of targets) {
    if (samplesToFrames(Math.max(0, s0), sampleRate, fps) === frame) return true
  }
  return false
}

/** Schedule a flash one second ahead of `nowSample` (or at 0 if already past). */
export function scheduleCalibratorFlash(nowSample: number, sampleRate: number, repeatSec = 0): CalibratorSchedule {
  const lead = Math.max(0, Math.round(sampleRate))
  const flashSample = Math.max(0, Math.trunc(nowSample) + lead)
  const repeatSamples = repeatSec > 0 ? Math.round(repeatSec * sampleRate) : 0
  return { flashSample, repeatSamples }
}

export function buildOverlayBurnIn(args: {
  clock: Pick<PictureOutputClock, 'sample' | 'sampleRate' | 'fps' | 'offsetSamples'>
  dropFrame: boolean
  prefs: PictureOverlayPrefs
  markers?: readonly OverlayMarker[]
  tempo?: OverlayTempo | null
  calibrator?: CalibratorSchedule | null
}): OverlayBurnIn {
  const effective = Math.max(0, Math.trunc(args.clock.sample + args.clock.offsetSamples))
  const sr = args.clock.sampleRate
  const fps = args.clock.fps
  const frame = samplesToFrames(effective, sr, fps)

  let timecode: string | null = null
  if (args.prefs.timecode) {
    try {
      timecode = samplesToTimecode(effective, sr, fps, args.dropFrame)
    } catch {
      timecode = framesToTimecode(frame, fps, false)
    }
  }

  let barsBeats: string | null = null
  if (args.prefs.barsBeats && args.tempo && args.tempo.tempo.length && args.tempo.sig.length) {
    try {
      const map = new TempoMap({ tempo: args.tempo.tempo, sig: args.tempo.sig }, args.tempo.sampleRate || sr)
      barsBeats = formatBbt(map.samplesToBbt(effective))
    } catch {
      barsBeats = null
    }
  }

  let feetFrames: string | null = null
  if (args.prefs.feetFrames) {
    feetFrames = framesToFeetFrames(frame, args.prefs.filmGauge)
  }

  const markers = args.markers ?? []
  const streamers = args.prefs.streamers ? streamersAt(effective, sr, markers) : []
  const punches = args.prefs.punches ? punchesAt(effective, sr, markers) : []

  return {
    timecode,
    barsBeats,
    feetFrames,
    safe: safeAreaBoxes(args.prefs),
    streamers,
    punches,
    flash: calibratorFlashActive(effective, sr, fps, args.calibrator)
  }
}

function validateOverlays(v: unknown): PictureOverlayPrefs | null {
  if (!plain(v)) return null
  const b = (k: string): boolean | null => (typeof v[k] === 'boolean' ? (v[k] as boolean) : null)
  const timecode = b('timecode')
  const barsBeats = b('barsBeats')
  const feetFrames = b('feetFrames')
  const safeAction = b('safeAction')
  const safeTitle = b('safeTitle')
  const streamers = b('streamers')
  const punches = b('punches')
  if (
    timecode == null ||
    barsBeats == null ||
    feetFrames == null ||
    safeAction == null ||
    safeTitle == null ||
    streamers == null ||
    punches == null
  ) {
    return null
  }
  const gauge = v['filmGauge']
  if (gauge !== '35mm-4perf') return null
  return { timecode, barsBeats, feetFrames, filmGauge: gauge, safeAction, safeTitle, streamers, punches }
}

/** Strict prefs from the window, or null. */
export function validatePictureOutputPrefs(v: unknown): PictureOutputPrefs | null {
  if (!plain(v)) return null
  const [lo, hi] = PICTURE_OFFSET_MS_LIMITS
  if (!finite(v['offsetMs'], lo, hi)) return null
  const overlays = validateOverlays(v['overlays'])
  if (!overlays) return null
  const lastRaw = v['lastMeasurementMs']
  if (!plain(lastRaw)) return null
  const lastMeasurementMs: Record<string, number> = {}
  for (const [k, val] of Object.entries(lastRaw)) {
    if (k.length > 64) continue
    if (!finite(val, lo, hi)) continue
    lastMeasurementMs[k] = val
  }
  return { offsetMs: v['offsetMs'], overlays, lastMeasurementMs }
}

/** Additive load: missing/older → defaults; unknown keys dropped. */
export function loadPictureOutputPrefs(raw: unknown): { settings: PictureOutputPrefs; notice?: string } {
  if (raw == null) return { settings: { ...DEFAULT_PICTURE_OUTPUT_PREFS, overlays: { ...DEFAULT_OVERLAY_PREFS }, lastMeasurementMs: {} } }
  const strict = validatePictureOutputPrefs(raw)
  if (strict) return { settings: strict }
  if (!plain(raw)) return { settings: { ...DEFAULT_PICTURE_OUTPUT_PREFS, overlays: { ...DEFAULT_OVERLAY_PREFS }, lastMeasurementMs: {} }, notice: 'Picture output prefs reset (invalid).' }
  const [lo, hi] = PICTURE_OFFSET_MS_LIMITS
  const offsetMs = finite(raw['offsetMs'], lo, hi) ? raw['offsetMs'] : 0
  const overlays = validateOverlays(raw['overlays']) ?? { ...DEFAULT_OVERLAY_PREFS }
  const lastMeasurementMs: Record<string, number> = {}
  if (plain(raw['lastMeasurementMs'])) {
    for (const [k, val] of Object.entries(raw['lastMeasurementMs'] as Record<string, unknown>)) {
      if (k.length <= 64 && finite(val, lo, hi)) lastMeasurementMs[k] = val
    }
  }
  return { settings: { offsetMs, overlays, lastMeasurementMs }, notice: 'Picture output prefs partially repaired.' }
}

/** Apply last measurement for a display into offsetMs (returns new prefs). */
export function applyLastMeasurement(prefs: PictureOutputPrefs, displayId: number | string): PictureOutputPrefs {
  const key = String(displayId)
  const ms = prefs.lastMeasurementMs[key]
  if (ms == null || !Number.isFinite(ms)) return prefs
  const [lo, hi] = PICTURE_OFFSET_MS_LIMITS
  return { ...prefs, offsetMs: Math.max(lo, Math.min(hi, ms)) }
}

/** Record a measurement for a display. */
export function recordMeasurement(prefs: PictureOutputPrefs, displayId: number | string, ms: number): PictureOutputPrefs {
  const [lo, hi] = PICTURE_OFFSET_MS_LIMITS
  if (!Number.isFinite(ms) || ms < lo || ms > hi) return prefs
  return { ...prefs, lastMeasurementMs: { ...prefs.lastMeasurementMs, [String(displayId)]: ms } }
}

/** Spot-check fps keys used by burn-in fixtures. */
export const OVERLAY_FIXTURE_FPS = FPS
