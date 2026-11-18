/**
 * Transport follower adapter (R13; spec docs/spec/2026-11-04-timing-model.md sections 2a/2b). Pure: no timers, no DOM,
 * no IPC; the caller passes the time.
 *
 * In music and combined projects the audio service is the master clock. This adapter turns the latest `transportState`
 * report into what the video preview's clock should do on each displayed frame: start, stop, seek, or play at a small
 * rate trim (1 +- 5 %). The master position comes from `masterPosition` (heard position, output latency removed) and the
 * decision from `correctDrift` with DEFAULT_DRIFT_POLICY; report delivery delay is not compensated (spec 2b).
 *
 * Units: times in milliseconds on the renderer's clock (`performance.now()`), positions in seconds of video time;
 * video second `t` is music sample `t * sampleRate + sync.videoOffsetSamples` (timebase.ts).
 */
import type { TransportState } from '../../../shared/audioProtocol'
import { masterPosition } from '../../../shared/music/transportContract'
import { DEFAULT_DRIFT_POLICY, correctDrift, type DriftPolicy } from '../../../shared/music/transportDrift'
import type { Fps, SyncModel, TempoMap } from '../../../shared/music/timebase'

/** What the follower needs to know about the open project. */
export interface FollowContext {
  tempo: TempoMap
  sync: SyncModel
  fps: Fps
  /** Video length in seconds; the picture never starts following past its last frame. */
  durationSec: number
}

/**
 * - none:  nothing to do (no report, a stale or foreign report, or the master is already matched).
 * - start: the master started playing and the picture is paused: seek to `seekSec`, then play.
 * - stop:  the master stopped: pause, then seek to `seekSec` so the paused picture matches exactly.
 * - seek:  jump to `seekSec` while playing (loop, locate, stalled decoder); rate back to 1.
 * - rate:  keep playing at `rate` until the next frame (1 = hold).
 */
export type FollowStep =
  | { kind: 'none'; stale: boolean }
  | { kind: 'start' | 'stop' | 'seek'; seekSec: number }
  | { kind: 'rate'; rate: number; driftMs: number }

/**
 * Delivery jitter filter window (ms). Reports reach the renderer through main and IPC with a variable delay (measured
 * 0-50 ms on a busy machine). Taken at face value, that variation reads as drift and the trim swings between its limits.
 * Each report's arrival is instead placed at its service time plus the smallest delay seen in this window: the jitter is
 * removed, the constant part of the delay stays uncompensated (spec 2b). The window is short so clock skew between the
 * renderer and the service cannot bias it much (a normal 100 ppm clock over 1 s = 0.1 ms; a 1 % bad clock = 10 ms, still
 * inside the fixture tolerances).
 */
export const JITTER_WINDOW_MS = 1000

export class TransportFollower {
  private latest: { rep: TransportState; arrivedMs: number } | null = null
  /** (arrival - service report time) of recent reports, renderer ms, for the jitter filter. */
  private delays: { at: number; offset: number }[] = []
  private correcting = false
  /** Stopped master position already acted on, or null while the master plays. A stopped master is acted on once per
   *  playing->stopped edge and once more whenever the stopped position changes (a locate); the service's 4 Hz stopped
   *  heartbeat carries a new seq each time and must not re-seek the picture (REVIEW-1.6.15 M1). */
  private stopSample: number | null = null
  /** The previous step saw a fresh playing report. The picture is started only when the master starts, so a picture the
   *  person paused while the music plays stays paused. */
  private masterWasPlaying = false

  private readonly policy: Readonly<DriftPolicy>

  constructor(policy: Readonly<DriftPolicy> = DEFAULT_DRIFT_POLICY) {
    this.policy = policy
  }

  /** A validated report arrived at `arrivedMs`. Older reports (lower seq) are ignored, except after a service restart
   *  (seq starts again), which shows as a report arriving well after the latest one. */
  onReport(rep: TransportState, arrivedMs: number): void {
    const l = this.latest
    if (l && rep.seq <= l.rep.seq && arrivedMs - l.arrivedMs < this.policy.staleMs) return
    if (l && rep.seq <= l.rep.seq) this.delays = [] // service restarted
    const serviceMs = (rep.reportTimeNs ?? rep.hostTimeNs) / 1e6
    const d = this.delays
    d.push({ at: arrivedMs, offset: arrivedMs - serviceMs })
    while (d.length && d[0]!.at < arrivedMs - JITTER_WINDOW_MS) d.shift()
    let min = Infinity
    for (const x of d) min = Math.min(min, x.offset)
    // The report as if it had arrived with the least delay seen lately (never later than it really arrived).
    this.latest = { rep, arrivedMs: Math.min(arrivedMs, serviceMs + min) }
  }

  /** Forget everything (project closed, follower turned off). */
  reset(): void {
    this.latest = null
    this.delays = []
    this.correcting = false
    this.stopSample = null
    this.masterWasPlaying = false
  }

  /** Called once per displayed frame with the preview clock's position and whether it is playing. */
  step(nowMs: number, followerSec: number, followerPlaying: boolean, ctx: FollowContext | null): FollowStep {
    const l = this.latest
    const wasPlaying = this.masterWasPlaying
    this.masterWasPlaying = false
    if (!l || !ctx || l.rep.master !== 'audio') return { kind: 'none', stale: false }
    const age = Math.max(0, nowMs - l.arrivedMs)
    if (age > this.policy.staleMs) {
      // An old reading says nothing about the follower's own clock: play on at rate 1 (spec 2b).
      // One late report says nothing about whether the master stopped: keep the playing memory, so a picture the person
      // paused while the music plays is not restarted when fresh reports resume (REVIEW-1.6.15 L3).
      this.masterWasPlaying = wasPlaying
      const was = this.correcting
      this.correcting = false
      return was ? { kind: 'rate', rate: 1, driftMs: 0 } : { kind: 'none', stale: true }
    }
    const sr = ctx.tempo.sr
    let masterSample: number
    try {
      masterSample = masterPosition(l.rep, age, ctx.tempo, ctx.sync, ctx.fps).sample
    } catch {
      // Report rate differs from the project rate: following would drift, so the preview keeps its own clock.
      return { kind: 'none', stale: false }
    }
    const offset = ctx.sync.videoOffsetSamples
    const masterSec = Math.max(0, (masterSample - offset) / sr)
    const lastFrameSec = Math.max(0, ctx.durationSec - ctx.fps.den / ctx.fps.num)
    if (!l.rep.playing) {
      if (this.stopSample === l.rep.samplePosition) return { kind: 'none', stale: false }
      this.stopSample = l.rep.samplePosition
      this.correcting = false
      return { kind: 'stop', seekSec: Math.min(masterSec, lastFrameSec) }
    }
    this.stopSample = null
    if (masterSample < offset) {
      // Pre-roll: the music plays before video time 0. Hold the picture paused at 0 (one pause + seek, no per-frame
      // re-seek) and start it when the music reaches video time 0 (REVIEW-1.6.15 L1).
      this.correcting = false
      return followerPlaying ? { kind: 'stop', seekSec: 0 } : { kind: 'none', stale: false }
    }
    this.masterWasPlaying = true
    if (!followerPlaying) {
      this.correcting = false
      return !wasPlaying && masterSec < lastFrameSec ? { kind: 'start', seekSec: masterSec } : { kind: 'none', stale: false }
    }
    const d = correctDrift(
      { followerSample: followerSec * sr + offset, masterSample, sampleRate: sr, masterPlaying: true, reportAgeMs: age, correcting: this.correcting },
      this.policy
    )
    this.correcting = d.correcting
    if (d.action === 'seek') return { kind: 'seek', seekSec: masterSec }
    return { kind: 'rate', rate: d.rate, driftMs: (d.driftSamples / sr) * 1000 }
  }
}
