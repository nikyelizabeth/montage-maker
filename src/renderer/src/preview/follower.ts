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
 * - start: the master plays and the picture does not: seek to `seekSec`, then play.
 * - stop:  the master stopped: pause, then seek to `seekSec` so the paused picture matches exactly.
 * - seek:  jump to `seekSec` while playing (loop, locate, stalled decoder); rate back to 1.
 * - rate:  keep playing at `rate` until the next frame (1 = hold).
 */
export type FollowStep =
  | { kind: 'none'; stale: boolean }
  | { kind: 'start' | 'stop' | 'seek'; seekSec: number }
  | { kind: 'rate'; rate: number; driftMs: number }

export class TransportFollower {
  private latest: { rep: TransportState; arrivedMs: number } | null = null
  private correcting = false
  /** Seq of the last stop report already acted on (a stopped master is acted on once per report). */
  private stopSeq = -1

  private readonly policy: Readonly<DriftPolicy>

  constructor(policy: Readonly<DriftPolicy> = DEFAULT_DRIFT_POLICY) {
    this.policy = policy
  }

  /** A validated report arrived at `arrivedMs`. Older reports (lower seq) are ignored, except after a service restart
   *  (seq starts again), which shows as a report arriving well after the latest one. */
  onReport(rep: TransportState, arrivedMs: number): void {
    const l = this.latest
    if (l && rep.seq <= l.rep.seq && arrivedMs - l.arrivedMs < this.policy.staleMs) return
    this.latest = { rep, arrivedMs }
  }

  /** Forget everything (project closed, follower turned off). */
  reset(): void {
    this.latest = null
    this.correcting = false
    this.stopSeq = -1
  }

  /** Called once per displayed frame with the preview clock's position and whether it is playing. */
  step(nowMs: number, followerSec: number, followerPlaying: boolean, ctx: FollowContext | null): FollowStep {
    const l = this.latest
    if (!l || !ctx || l.rep.master !== 'audio') return { kind: 'none', stale: false }
    const age = Math.max(0, nowMs - l.arrivedMs)
    if (age > this.policy.staleMs) {
      // An old reading says nothing about the follower's own clock: play on at rate 1 (spec 2b).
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
      if (this.stopSeq === l.rep.seq) return { kind: 'none', stale: false }
      this.stopSeq = l.rep.seq
      this.correcting = false
      return { kind: 'stop', seekSec: Math.min(masterSec, lastFrameSec) }
    }
    this.stopSeq = -1
    if (!followerPlaying) {
      this.correcting = false
      return masterSec < lastFrameSec ? { kind: 'start', seekSec: masterSec } : { kind: 'none', stale: false }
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
