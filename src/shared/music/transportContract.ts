/**
 * AV transport contract (R13; spec docs/spec/2026-11-04-timing-model.md section 2a). Pure: no Electron, no timers.
 *
 * Audio is the master clock. The audio service owns the sample position; everything else (video preview, meters, the
 * musical readout) is derived from one master sample through `timebase.ts`, so the three domains always agree:
 *
 *   sample (integer, project rate)  <-> beats (quarter notes, fractional, via the tempo map)
 *   sample                          <-> video frame (integer, rational fps, through SyncModel.videoOffsetSamples)
 *
 * Rounding follows timebase.ts: sample -> frame floors (the frame on screen), frame -> sample is the frame's first sample,
 * beats -> sample is the nearest sample. Beats here are quarter notes (TICKS_PER_QUARTER ticks), independent of the
 * time signature's denominator; use `bbt` for bar/beat display.
 */
import { audiblePositionAt, serviceNowNs, type TransportState } from '../audioProtocol'
import {
  TICKS_PER_QUARTER,
  framesToTimecode,
  isDropFrameRate,
  musicSampleToVideoFrame,
  videoFrameToMusicSample,
  type Bbt,
  type Fps,
  type SyncModel,
  type TempoMap,
} from './timebase'

/** One instant of the transport in every domain. All fields come from `sample`; none is stored separately. */
export interface TransportPosition {
  /** Master position in samples at the project rate (>= 0). */
  sample: number
  /** Quarter-note beats from music zero (fractional). */
  beats: number
  bbt: Bbt
  /** Video frame showing at `sample` (0 before video zero). */
  frame: number
  /** Timecode of `frame` (drop-frame for 29.97 / 59.94). */
  timecode: string
}

/** Sample -> quarter-note beats (fractional). `sample` >= 0. */
export function samplesToBeats(tempo: TempoMap, sample: number): number {
  return tempo.samplesToTicks(sample) / TICKS_PER_QUARTER
}

/** Quarter-note beats -> nearest sample. `beats` >= 0. */
export function beatsToSamples(tempo: TempoMap, beats: number): number {
  return tempo.ticksToSamples(beats * TICKS_PER_QUARTER)
}

/** Video frame -> beats at the frame's first sample (frames before music zero clamp to beat 0). */
export function framesToBeats(frame: number, tempo: TempoMap, sync: SyncModel, fps: Fps): number {
  return samplesToBeats(tempo, Math.max(0, videoFrameToMusicSample(frame, sync, tempo.sr, fps)))
}

/** Beats -> the video frame showing at that beat. */
export function beatsToFrames(beats: number, tempo: TempoMap, sync: SyncModel, fps: Fps): number {
  return musicSampleToVideoFrame(beatsToSamples(tempo, beats), sync, tempo.sr, fps)
}

/** Every domain for one master sample. Negative samples (count-in) clamp to 0. */
export function positionAt(sample: number, tempo: TempoMap, sync: SyncModel, fps: Fps): TransportPosition {
  const s = Math.max(0, Math.round(sample))
  const frame = musicSampleToVideoFrame(s, sync, tempo.sr, fps)
  return {
    sample: s,
    beats: samplesToBeats(tempo, s),
    bbt: tempo.samplesToBbt(s),
    frame,
    timecode: framesToTimecode(frame, fps, isDropFrameRate(fps)),
  }
}

/**
 * The master position a follower should present now: the heard position (output latency removed) extrapolated from the
 * latest report by the follower's own elapsed time since it arrived (`sinceArrivalMs`, >= 0).
 * The report's sample rate must equal the tempo map's (the project rate); a mismatch throws, since mixing rates would
 * silently drift.
 */
export function masterPosition(report: TransportState, sinceArrivalMs: number, tempo: TempoMap, sync: SyncModel, fps: Fps): TransportPosition {
  if (report.sampleRate !== tempo.sr) throw new RangeError('transport report rate differs from the project rate')
  return positionAt(audiblePositionAt(report, serviceNowNs(report, sinceArrivalMs)), tempo, sync, fps)
}
