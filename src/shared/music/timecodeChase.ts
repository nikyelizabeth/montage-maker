/**
 * ST6b: timecode chase (follow) engine, source-agnostic and pure (no Electron, no timers, no IO).
 * Inputs are observations "timecode T was valid at host time t" from LTC (ltcPull frames, hostNs of bit 0) or MTC
 * (completed quarter-frame sets / full frames). The engine fits a line through the recent observations (least squares,
 * robust to MIDI jitter), locks after `lockFrames` consistent frames, freewheels through short dropouts, re-locks on
 * timecode jumps and tells the transport what to do: locate (+play), stop, or a speed ratio for players that can
 * varispeed. Timecode gives POSITION only: long-term sample-clock agreement needs word clock / genlock (see help).
 */
import { LTC_RATES, type LtcRateId } from '../ltcProtocol'

export type ChaseResolve = 'varispeed' | 'jump'
export type ChaseState = 'idle' | 'locking' | 'locked' | 'freewheel'

export interface ChaseSettings {
  rate: LtcRateId
  /** Timecode (frame count since midnight) that corresponds to timeline 0, e.g. 01:00:00:00. */
  startOffsetFrames: number
  /** Per-source offset: positive when the source arrives late (cable, converter, input latency). */
  sourceOffsetMs: number
  /** Keep running this many frames after the timecode stops before stopping the transport. */
  freewheelFrames: number
  /** Transport error (frames) above which the follower jumps instead of resolving. */
  jumpThresholdFrames: number
  /** varispeed: trim the player speed for small errors; jump: nominal speed, locate only. */
  resolve: ChaseResolve
  /** Consistent frames needed before the transport is started (lock time). */
  lockFrames: number
}

export const DEFAULT_CHASE: ChaseSettings = { rate: 2, startOffsetFrames: 0, sourceOffsetMs: 0, freewheelFrames: 8, jumpThresholdFrames: 4, resolve: 'jump', lockFrames: 3 }

export interface ChaseTransport { playing: boolean; positionSec: number }
export type ChaseCommand = { kind: 'none' } | { kind: 'locate'; sec: number; play: boolean } | { kind: 'stop' }
export interface ChaseStep { state: ChaseState; targetSec: number; errorFrames: number; ratio: number; command: ChaseCommand }
export interface ChaseObservation { sec: number; t: number; dir: 1 | -1 }

const DAY = 86400
const WINDOW = 16
/** Pull/IPC slack: observations arrive in bursts from a polled queue. */
const SLACK = 0.1
/** After a locate the transport needs a moment; no new jump decision until then. */
const SETTLE = 0.25
/** varispeed: time constant (s) over which a small error is resolved; ratio limited to +/-10 %. */
const RESOLVE_S = 1

export function rateInfo(rate: LtcRateId) { return LTC_RATES[rate] }
export function frameSeconds(rate: LtcRateId): number { const r = LTC_RATES[rate]; return r.den / r.num }

/** Frame count since midnight for h:m:s:f (drop-frame aware). */
export function tcToFrameCount(tc: readonly [number, number, number, number], rate: LtcRateId): number {
  const r = LTC_RATES[rate]
  const total = ((tc[0] * 60 + tc[1]) * 60 + tc[2]) * r.nominal + tc[3]
  if (!r.drop) return total
  const mins = tc[0] * 60 + tc[1]
  return total - 2 * (mins - Math.floor(mins / 10))
}

export function frameCountToTc(frames: number, rate: LtcRateId): [number, number, number, number] {
  const r = LTC_RATES[rate]
  const day = tcToFrameCount([24, 0, 0, 0], rate)
  let f = ((Math.floor(frames) % day) + day) % day
  if (r.drop) {
    const d = Math.floor(f / 17982), m = f % 17982
    f += 18 * d + (m > 1 ? 2 * Math.floor((m - 2) / 1798) : 0)
  }
  const fps = r.nominal
  return [Math.floor(f / (fps * 3600)) % 24, Math.floor(f / (fps * 60)) % 60, Math.floor(f / fps) % 60, f % fps]
}

/** Real-time seconds since midnight of a frame count (29.97 counts run at 30000/1001 fps). */
export function frameCountSeconds(frames: number, rate: LtcRateId): number { return frames * frameSeconds(rate) }

export function formatTc(tc: readonly [number, number, number, number], drop: boolean): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(tc[0])}:${p(tc[1])}:${p(tc[2])}${drop ? ';' : ':'}${p(tc[3])}`
}

export class TimecodeChase {
  private s: ChaseSettings
  private obs: { t: number; sec: number }[] = []
  private st: ChaseState = 'idle'
  private consistent = 0
  private dir: 1 | -1 = 1
  private slope = 1
  private anchorT = 0
  private anchorSec = 0
  private lastObsT = -Infinity
  private pendingLocate = false
  private settleUntil = -Infinity

  constructor(settings: Partial<ChaseSettings> = {}) { this.s = { ...DEFAULT_CHASE, ...settings } }

  configure(settings: Partial<ChaseSettings>): void { this.s = { ...this.s, ...settings } }
  settings(): ChaseSettings { return { ...this.s } }
  state(): ChaseState { return this.st }
  /** Source speed relative to the host clock (signed); 1 = nominal. */
  speed(): number { return this.slope }
  /** Source clock vs host clock in parts per million (from the fitted slope). */
  driftPpm(): number { return (Math.abs(this.slope) - 1) * 1e6 }
  reset(): void { this.obs = []; this.st = 'idle'; this.consistent = 0; this.lastObsT = -Infinity; this.pendingLocate = false; this.settleUntil = -Infinity }

  private fd(): number { return frameSeconds(this.s.rate) }

  private predict(t: number): number { return this.anchorSec + this.slope * (t - this.anchorT) }

  /** Feed one observation (timecode seconds since midnight valid at host time t). */
  observe(o: ChaseObservation): void {
    const fd = this.fd()
    let sec = o.sec
    if (this.obs.length > 0) {
      const pred = this.predict(o.t)
      let diff = sec - pred
      if (diff > DAY / 2) diff -= DAY
      if (diff < -DAY / 2) diff += DAY
      sec = pred + diff // unwrap midnight
      const gap = o.t - this.lastObsT
      if (Math.abs(diff) > 1.5 * fd || o.dir !== this.dir || gap > fd * this.s.freewheelFrames + SLACK) {
        this.obs = []
        this.consistent = 0
        if (this.st === 'locked') this.st = 'freewheel'
        sec = o.sec
      }
    }
    if (this.obs.length === 0) { this.slope = o.dir; this.dir = o.dir }
    this.obs.push({ t: o.t, sec })
    if (this.obs.length > WINDOW) this.obs.shift()
    this.consistent++
    this.lastObsT = o.t
    this.fit()
    // From freewheel the transport is already running: the jump threshold decides, no forced locate.
    if (this.st !== 'locked' && this.consistent >= this.s.lockFrames) { this.pendingLocate = this.st !== 'freewheel'; this.st = 'locked' }
    else if (this.st === 'idle') this.st = 'locking'
  }

  private fit(): void {
    const n = this.obs.length
    const last = this.obs[n - 1]!
    if (n < 3) { this.anchorT = last.t; this.anchorSec = last.sec; this.slope = this.dir; return }
    let mt = 0, ms = 0
    for (const p of this.obs) { mt += p.t; ms += p.sec }
    mt /= n; ms /= n
    let sxx = 0, sxy = 0
    for (const p of this.obs) { sxx += (p.t - mt) ** 2; sxy += (p.t - mt) * (p.sec - ms) }
    const slope = sxx > 0 ? sxy / sxx : this.dir
    // A stopped (parked) or crawling source is legal; a wild slope from too short a span is not.
    this.slope = Math.max(-1.5, Math.min(1.5, slope))
    this.anchorT = last.t
    this.anchorSec = ms + this.slope * (last.t - mt)
  }

  /** Timeline seconds the transport should be at, at host time t. */
  targetAt(t: number): number {
    return this.predict(t) - frameCountSeconds(this.s.startOffsetFrames, this.s.rate) + this.s.sourceOffsetMs / 1000
  }

  /** Decide what the transport does now. Call often (every pull, 10-50 ms). */
  update(t: number, transport: ChaseTransport): ChaseStep {
    const fd = this.fd()
    const none: ChaseCommand = { kind: 'none' }
    const since = t - this.lastObsT
    if (this.st === 'locking' && since > fd * this.s.freewheelFrames + SLACK) this.reset()
    if (this.st === 'idle' || this.st === 'locking') return { state: this.st, targetSec: 0, errorFrames: 0, ratio: 1, command: none }
    if (this.st === 'locked' && since > 2 * fd + SLACK) this.st = 'freewheel'
    if (this.st === 'freewheel' && since > fd * this.s.freewheelFrames + SLACK) {
      this.reset()
      return { state: 'idle', targetSec: 0, errorFrames: 0, ratio: 1, command: transport.playing ? { kind: 'stop' } : none }
    }
    const target = this.targetAt(t)
    const err = transport.positionSec - target
    const errorFrames = err / fd
    const step = (command: ChaseCommand, ratio = 1): ChaseStep => ({ state: this.st, targetSec: target, errorFrames, ratio, command })
    // Before the start offset: park at 0 and wait for the timecode to get there.
    if (target < 0) {
      if (transport.playing) return step({ kind: 'stop' })
      if (Math.abs(transport.positionSec) > 1e-6 && t >= this.settleUntil) { this.settleUntil = t + SETTLE; return step({ kind: 'locate', sec: 0, play: false }) }
      return step(none)
    }
    // Reverse or parked source: follow position (scrub), never play.
    if (this.dir < 0 || Math.abs(this.slope) < 0.05) {
      if (transport.playing) return step({ kind: 'stop' })
      if (Math.abs(err) > fd && t >= this.settleUntil) { this.settleUntil = t + SETTLE; return step({ kind: 'locate', sec: target, play: false }) }
      return step(none)
    }
    if (!transport.playing || this.pendingLocate || (Math.abs(errorFrames) > this.s.jumpThresholdFrames && t >= this.settleUntil)) {
      if (t < this.settleUntil && !this.pendingLocate) return step(none)
      this.pendingLocate = false
      this.settleUntil = t + SETTLE
      return step({ kind: 'locate', sec: target, play: true }, this.s.resolve === 'varispeed' ? Math.max(0.9, Math.min(1.1, Math.abs(this.slope))) : 1)
    }
    if (this.s.resolve === 'varispeed') {
      const ratio = Math.max(0.9, Math.min(1.1, Math.abs(this.slope) * (1 - err / RESOLVE_S)))
      return step(none, ratio)
    }
    return step(none, 1)
  }
}
