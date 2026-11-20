/**
 * CE-waveform-meters: display-only vertical waveform zoom + peak/RMS from preview waveform peaks
 * (100 values/sec, 0..255). Never changes gain and never starts the audio service.
 */
import { peakHold, type PeakHold } from '../../../shared/musicUi'

/** Peaks per second from `preview.waveform` / `proxies.waveform`. */
export const WAVEFORM_PEAK_RATE = 100

export const WAVEFORM_ZOOM_MIN = 1
export const WAVEFORM_ZOOM_MAX = 8
export const WAVEFORM_ZOOM_DEFAULT = 1

/** Window (seconds) used when sampling peak/RMS at the playhead. */
export const METER_WINDOW_SEC = 0.05

export const clampWaveformZoom = (z: number): number => {
  if (!Number.isFinite(z)) return WAVEFORM_ZOOM_DEFAULT
  return Math.max(WAVEFORM_ZOOM_MIN, Math.min(WAVEFORM_ZOOM_MAX, Math.round(z * 100) / 100))
}

/** Next zoom after a wheel notch or button step (display only). */
export const stepWaveformZoom = (z: number, dir: 1 | -1): number => {
  const cur = clampWaveformZoom(z)
  const factors = [1, 1.25, 1.5, 2, 2.5, 3, 4, 5, 6, 8]
  if (dir > 0) {
    const next = factors.find((f) => f > cur + 1e-6)
    return clampWaveformZoom(next ?? WAVEFORM_ZOOM_MAX)
  }
  for (let i = factors.length - 1; i >= 0; i--) {
    if (factors[i] < cur - 1e-6) return clampWaveformZoom(factors[i])
  }
  return WAVEFORM_ZOOM_MIN
}

/**
 * Half-height of a drawn waveform column in pixels. Zoom enlarges the ink only; values above the
 * clip half-height are clipped (never a gain change).
 */
export const waveHalfHeight = (peak01: number, halfH: number, zoom: number): number => {
  const h = Math.max(0, halfH)
  if (h <= 0) return 0
  const p = Math.max(0, Math.min(1, peak01))
  const z = clampWaveformZoom(zoom)
  return Math.min(h, Math.max(0.5, p * h * z))
}

export interface LaneMeterSample {
  /** Linear 0..1 peak in the window. */
  peak: number
  /** Linear 0..1 RMS in the window. */
  rms: number
}

const EMPTY: LaneMeterSample = { peak: 0, rms: 0 }

/**
 * Peak + RMS from a preview waveform at `timeSec` (source time). Reuses `out` when provided (no alloc).
 */
export function sampleWaveformMeter(
  peaks: Uint8Array | null | undefined,
  timeSec: number,
  windowSec = METER_WINDOW_SEC,
  out?: LaneMeterSample
): LaneMeterSample {
  const dest = out ?? { peak: 0, rms: 0 }
  if (!peaks || peaks.length === 0 || !Number.isFinite(timeSec) || timeSec < 0) {
    dest.peak = 0
    dest.rms = 0
    return dest
  }
  const win = Math.max(1 / WAVEFORM_PEAK_RATE, windowSec)
  const i0 = Math.max(0, Math.floor(timeSec * WAVEFORM_PEAK_RATE))
  const i1 = Math.min(peaks.length, Math.max(i0 + 1, Math.ceil((timeSec + win) * WAVEFORM_PEAK_RATE)))
  let max = 0
  let sumSq = 0
  let n = 0
  for (let i = i0; i < i1; i++) {
    const v = peaks[i]! / 255
    if (v > max) max = v
    sumSq += v * v
    n++
  }
  dest.peak = max
  dest.rms = n > 0 ? Math.sqrt(sumSq / n) : 0
  return dest
}

export const linearToDb = (v: number): number => (v > 1e-9 ? 20 * Math.log10(v) : -Infinity)

export interface LaneMeterState {
  peak: PeakHold
  rms: PeakHold
  /** Last drawn peak (linear) — reused to avoid allocs. */
  sample: LaneMeterSample
  lastAt: number
}

export const createLaneMeterState = (): LaneMeterState => ({
  peak: { db: -Infinity, at: 0 },
  rms: { db: -Infinity, at: 0 },
  sample: { peak: 0, rms: 0 },
  lastAt: 0
})

/**
 * Update hold meters from a peak buffer. Throttle via `minMs` (default 33ms). When `reduceMotion`,
 * hold snaps to the current level (no fall). Mutates `state` in place.
 */
export function tickLaneMeter(
  state: LaneMeterState,
  peaks: Uint8Array | null | undefined,
  sourceTimeSec: number,
  nowMs: number,
  opts?: { reduceMotion?: boolean; minMs?: number; windowSec?: number }
): LaneMeterState {
  const minMs = opts?.minMs ?? 33
  if (nowMs - state.lastAt < minMs && state.lastAt > 0) return state
  state.lastAt = nowMs
  sampleWaveformMeter(peaks, sourceTimeSec, opts?.windowSec ?? METER_WINDOW_SEC, state.sample)
  const peakDb = linearToDb(state.sample.peak)
  const rmsDb = linearToDb(state.sample.rms)
  if (opts?.reduceMotion) {
    state.peak = { db: peakDb, at: nowMs }
    state.rms = { db: rmsDb, at: nowMs }
  } else {
    state.peak = peakHold(state.peak, peakDb, nowMs)
    state.rms = peakHold(state.rms, rmsDb, nowMs)
  }
  return state
}

/** Draw a compact peak (outer) + RMS (inner) bar into a lane header. No allocations. */
export function drawLaneHeaderMeter(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  state: LaneMeterState,
  colors: { track: string; peak: string; rms: string; clip: string }
): void {
  const pad = 1
  const bw = Math.max(3, w - pad * 2)
  const bh = Math.max(6, h - pad * 2)
  const bx = x + pad
  const by = y + pad
  // Always-visible well + rim so the meter reads at default lane height even at silence.
  c.fillStyle = colors.track
  c.fillRect(bx, by, bw, bh)
  c.strokeStyle = colors.peak
  c.lineWidth = 1
  c.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1)
  const peakLin = state.sample.peak
  const rmsLin = state.sample.rms
  const holdLin = state.peak.db > -120 ? Math.min(1, Math.pow(10, state.peak.db / 20)) : 0
  const rmsH = Math.round(rmsLin * bh)
  const peakH = Math.round(peakLin * bh)
  const holdY = by + bh - Math.round(holdLin * bh)
  if (rmsH > 0) {
    c.fillStyle = colors.rms
    c.fillRect(bx + 1, by + bh - rmsH, Math.max(1, bw - 2), rmsH)
  }
  if (peakH > rmsH) {
    c.fillStyle = colors.peak
    c.fillRect(bx + 1, by + bh - peakH, Math.max(1, bw - 2), peakH - rmsH)
  }
  if (holdLin > 0) {
    c.fillStyle = peakLin >= 0.99 ? colors.clip : colors.peak
    c.fillRect(bx + 1, Math.max(by, holdY), Math.max(1, bw - 2), 1)
  }
}

export const emptyMeterSample = (): LaneMeterSample => ({ ...EMPTY })
