// Multitrack recording rules (DAW-C2): input assignment, record-arm, monitoring modes, safe input gain, peak-hold and the
// latency indicator. Pure and Electron-free. Recording itself runs in the native audio service (native/audio-service/src/
// RecEngine.h); the renderer only sends commands and shows reports, so none of this touches audio samples.
import { layoutChannelCount, type Layout } from './channelLayout'
import { compensationSource, type MeasuredRoundTrip } from '../audioRoundTrip'

/** Same limits as the native side (RecEngine.h kMaxTrackChannels, kMaxInputGain, kMaxDeviceInputs). */
export const MAX_TRACK_INPUT_CHANNELS = 8
export const MAX_DEVICE_INPUTS = 64
export const MIN_INPUT_GAIN = 0
export const MAX_INPUT_GAIN = 4

/** Safe input gain: non-finite falls back to unity, everything else is clamped to [0, 4] (+12 dB). Never throws. */
export function clampInputGain(g: unknown): number {
  if (typeof g !== 'number' || !Number.isFinite(g)) return 1
  return Math.min(MAX_INPUT_GAIN, Math.max(MIN_INPUT_GAIN, g))
}

export function gainToDb(g: number): number {
  return g <= 0 ? -Infinity : 20 * Math.log10(g)
}

// ---- input assignment ---------------------------------------------------------------------------------------------

export interface InputAssignment { channels: number[] } // device input channel indices, one per track channel

/** Validates an assignment against the track's layout and the open device. Returns an error text or null. */
export function checkInputAssignment(a: InputAssignment, layout: Layout, deviceInputs: number): string | null {
  const need = layoutChannelCount(layout)
  if (need > MAX_TRACK_INPUT_CHANNELS) return `A track can record at most ${MAX_TRACK_INPUT_CHANNELS} channels (this layout has ${need}).`
  if (deviceInputs <= 0) return 'No input device is open.'
  if (!Array.isArray(a.channels) || a.channels.length !== need) return `This track needs ${need} input channel${need === 1 ? '' : 's'}.`
  const seen = new Set<number>()
  for (const c of a.channels) {
    if (!Number.isInteger(c) || c < 0 || c >= Math.min(deviceInputs, MAX_DEVICE_INPUTS)) return `Input ${Number.isInteger(c) ? c + 1 : '?'} is not available on this device.`
    if (seen.has(c)) return `Input ${c + 1} is used twice on one track.`
    seen.add(c)
  }
  return null
}

/** Default assignment for a track: the first free inputs in order (mono -> next input, stereo -> next pair, ...). */
export function defaultAssignment(layout: Layout, deviceInputs: number, taken: ReadonlySet<number> = new Set()): InputAssignment | null {
  const need = layoutChannelCount(layout)
  if (need > MAX_TRACK_INPUT_CHANNELS) return null
  const out: number[] = []
  for (let i = 0; i < Math.min(deviceInputs, MAX_DEVICE_INPUTS) && out.length < need; i++) if (!taken.has(i)) out.push(i)
  return out.length === need ? { channels: out } : null
}

// ---- record arm, monitoring ---------------------------------------------------------------------------------------

/** `auto`: monitor the input while armed and the transport is stopped or recording (not while only playing back). */
export type MonitorMode = 'off' | 'auto' | 'software' | 'hardware'
export const MONITOR_MODES: readonly MonitorMode[] = ['off', 'auto', 'software', 'hardware']

export function parseMonitorMode(v: unknown): MonitorMode {
  return typeof v === 'string' && (MONITOR_MODES as readonly string[]).includes(v) ? (v as MonitorMode) : 'auto'
}

export interface MonitorInput {
  mode: MonitorMode
  armed: boolean
  transportPlaying: boolean
  recording: boolean
  /** The device/driver offers direct (hardware) monitoring. Unknown is false: it is labelled, never assumed. */
  hardwareAvailable: boolean
  muted: boolean
  /** Some track is soloed and this one is not. */
  silencedBySolo: boolean
}

export type MonitorSource = 'none' | 'software' | 'hardware'
export interface MonitorResult {
  /** What the audio service should do for this track. `hardware` means the device does it: the service mixes nothing. */
  source: MonitorSource
  /** A short UI label for the monitor state (always set, so the state is never colour-only). */
  label: string
  /** The requested mode cannot be honoured (hardware without device support): label says so, nothing is silently swapped. */
  unavailable: boolean
}

/**
 * Monitoring state machine. Recording is NOT affected by mute, solo or monitoring: a take is always captured when armed and
 * recording ("no loss of work"). Mute/solo only silence the software monitor mix. Hardware monitoring is outside this
 * process, so mute/solo cannot silence it; the label says so.
 */
export function resolveMonitor(i: MonitorInput): MonitorResult {
  if (i.mode === 'off') return { source: 'none', label: 'Monitor off', unavailable: false }
  if (!i.armed) return { source: 'none', label: 'Monitor idle (not armed)', unavailable: false }
  if (i.mode === 'hardware') {
    if (!i.hardwareAvailable) return { source: 'none', label: 'Hardware monitoring unavailable on this device', unavailable: true }
    return { source: 'hardware', label: 'Hardware monitor (device)', unavailable: false }
  }
  if (i.mode === 'auto' && i.transportPlaying && !i.recording) return { source: 'none', label: 'Auto monitor: playback', unavailable: false }
  if (i.muted) return { source: 'none', label: 'Monitor silenced (muted)', unavailable: false }
  if (i.silencedBySolo) return { source: 'none', label: 'Monitor silenced (solo)', unavailable: false }
  return { source: 'software', label: i.mode === 'auto' ? 'Auto monitor: input' : 'Software monitor', unavailable: false }
}

/** An armed track records whenever the take is running, whatever mute, solo or monitoring say. */
export function recordsInTake(t: { armed: boolean; hasInput: boolean }): boolean {
  return t.armed && t.hasInput
}

export interface ArmCheck { ok: boolean; reason: string | null }
export function canArm(t: { hasInput: boolean; deviceOpen: boolean }): ArmCheck {
  if (!t.deviceOpen) return { ok: false, reason: 'no device' }
  if (!t.hasInput) return { ok: false, reason: 'no input assigned' }
  return { ok: true, reason: null }
}

/**
 * MX-1c: what a mixer strip shows for record arm. `ordinal` is the strip's position among the audio tracks (input N records to the
 * N-th audio track). `null` = recording is not available, so the strip shows no record controls. A disabled arm always carries its reason.
 */
export interface StripArm { inputLabel: string | null; armed: boolean; enabled: boolean; reason: string | null }
export function stripArm(ordinal: number, rec: { available: boolean; deviceInputs: number; tracks: readonly { armed: boolean }[] } | null): StripArm | null {
  if (!rec || !rec.available) return null
  const input = rec.tracks[ordinal]
  const check = canArm({ hasInput: input !== undefined, deviceOpen: rec.deviceInputs > 0 })
  const reason = check.ok ? null : check.reason === 'no device' ? 'No audio input is open. Choose an input in device setup.' : 'No input is set up for this track. Use Set up inputs under the mixer.'
  return { inputLabel: input !== undefined ? `Input ${ordinal + 1}` : null, armed: input?.armed === true, enabled: check.ok, reason }
}

// ---- meters ---------------------------------------------------------------------------------------------------------

export const PEAK_HOLD_MS = 1500
export const PEAK_FALL_DB_PER_S = 20
export const METER_FLOOR_DB = -90

export interface MeterState { holdDb: number; heldAtMs: number; clipped: boolean; lastMs: number }
export const newMeter = (nowMs = 0): MeterState => ({ holdDb: METER_FLOOR_DB, heldAtMs: nowMs, clipped: false, lastMs: nowMs })

export function linearToDb(x: number): number {
  return x > 0 && Number.isFinite(x) ? Math.max(METER_FLOOR_DB, 20 * Math.log10(x)) : METER_FLOOR_DB
}

/**
 * Peak-hold: a new higher peak is held for PEAK_HOLD_MS, then falls at PEAK_FALL_DB_PER_S. `clippedSamples` is the native
 * sticky clip count: once set the clip indicator stays on until `resetMeterClip` (never clears itself).
 */
export function updateMeter(m: MeterState, peakLinear: number, nowMs: number, clippedLatched: boolean): MeterState {
  const db = linearToDb(peakLinear)
  let { holdDb, heldAtMs } = m
  if (db >= holdDb) { holdDb = db; heldAtMs = nowMs }
  else if (nowMs - heldAtMs > PEAK_HOLD_MS) {
    const fall = ((nowMs - Math.max(heldAtMs + PEAK_HOLD_MS, m.lastMs)) / 1000) * PEAK_FALL_DB_PER_S
    holdDb = Math.max(db, METER_FLOOR_DB, holdDb - fall)
  }
  return { holdDb, heldAtMs, clipped: m.clipped || clippedLatched || peakLinear >= 1, lastMs: nowMs }
}
export const resetMeterClip = (m: MeterState): MeterState => ({ ...m, clipped: false })

// ---- latency indicator (from the ARCH-1 protocol v2 report, never a constant) -----------------------------------------

export interface LatencyReport { inputLatencySamples: number; outputLatencySamples: number; sampleRate: number; clockSource: 'device' | 'null' }
export interface LatencyIndicator {
  state: 'measured' | 'no-report' | 'no-device'
  inputMs: number | null
  outputMs: number | null
  roundTripMs: number | null
  label: string
  /** Samples to shift a recorded take earlier by (input + output latency). Null when the report is absent: DAW-C3/C7 must not compensate then. */
  compensationSamples: number | null
  /** DAW-ASIO2c §5: where compensationSamples comes from. A loopback measurement for this exact setup wins over the driver report. */
  source: 'Measured' | 'Reported' | null
}

/**
 * `measured` (DAW-ASIO2c §5) = the stored round trip for the open backend + driver + buffer + rate (findMeasured); it wins
 * over the driver-reported input + output latency (compensationSource in audioRoundTrip.ts).
 */
export function latencyIndicator(r: LatencyReport | null | undefined, measured?: MeasuredRoundTrip): LatencyIndicator {
  if (!r || !(r.sampleRate > 0) || !Number.isFinite(r.inputLatencySamples) || !Number.isFinite(r.outputLatencySamples)) {
    return { state: 'no-report', inputMs: null, outputMs: null, roundTripMs: null, label: 'Latency unknown (no report from the audio service)', compensationSamples: null, source: null }
  }
  if (r.clockSource === 'null') {
    return { state: 'no-device', inputMs: null, outputMs: null, roundTripMs: null, label: 'No device (latency not measured)', compensationSamples: null, source: null }
  }
  const ms = (s: number): number => Math.round((s / r.sampleRate) * 10000) / 10
  const inputMs = ms(r.inputLatencySamples), outputMs = ms(r.outputLatencySamples)
  const use = measured && measured.sampleRate === r.sampleRate ? measured : undefined
  const comp = compensationSource(use, r.inputLatencySamples + r.outputLatencySamples)!
  const roundTripMs = comp.source === 'Measured' ? ms(comp.samples) : Math.round((inputMs + outputMs) * 10) / 10
  return {
    state: 'measured', inputMs, outputMs, roundTripMs,
    label: comp.source === 'Measured' ? `Measured round trip ${roundTripMs} ms` : `Reported latency in ${inputMs} ms + out ${outputMs} ms = ${roundTripMs} ms`,
    compensationSamples: comp.samples,
    source: comp.source
  }
}
