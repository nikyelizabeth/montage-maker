/**
 * ST6a (c): MIDI Clock -> transport chase decision. Pure: no clock, no IPC. Input is the follower's state (running, beat position
 * at host time t) plus the transport; output is the same ChaseStep the timecode chase produces, so main applies it through the
 * one existing transport path. The position is mapped through the project tempo map (ticks -> seconds); the project tempo is
 * NOT changed by an external clock (a clock whose tempo differs from the project's simply re-locates; documented in the help).
 */
import { TICKS_PER_QUARTER, type TempoMap } from './timebase'
import type { ChaseStep, ChaseTransport } from './timecodeChase'

export interface ClockFollowerView { enabled: boolean; running: boolean; beatAt(t: number): number }

/** Transport error (seconds) above which a running clock re-locates the transport. */
export const CLOCK_JUMP_SEC = 0.05
/** After a locate/start the transport needs a moment; no new decision until then. */
export const CLOCK_SETTLE_SEC = 0.3

export class MidiClockChase {
  private wasRunning = false
  private settleUntil = -Infinity

  reset(): void { this.wasRunning = false; this.settleUntil = -Infinity }

  update(t: number, f: ClockFollowerView, tr: ChaseTransport, tempo: TempoMap | null): ChaseStep {
    const none = { kind: 'none' } as const
    const idle: ChaseStep = { state: 'idle', targetSec: 0, errorFrames: 0, ratio: 1, command: none }
    if (!f.enabled || !tempo) { this.reset(); return idle }
    const targetSec = tempo.ticksToSamplesExact(Math.max(0, f.beatAt(t)) * TICKS_PER_QUARTER) / tempo.sr
    const err = targetSec - tr.positionSec
    if (f.running) {
      this.wasRunning = true
      if (t < this.settleUntil) return { state: 'locked', targetSec, errorFrames: 0, ratio: 1, command: none }
      if (!tr.playing || Math.abs(err) > CLOCK_JUMP_SEC) {
        this.settleUntil = t + CLOCK_SETTLE_SEC
        return { state: 'locked', targetSec, errorFrames: 0, ratio: 1, command: { kind: 'locate', sec: targetSec, play: true } }
      }
      return { state: 'locked', targetSec, errorFrames: 0, ratio: 1, command: none }
    }
    // Stopped by the leader: stop once, and only a transport this follower was driving. A parked position (SPP) is applied by
    // the next Start/Continue (the transport is not playing, so it locates then); a stopped transport is never moved here.
    if (this.wasRunning) {
      this.wasRunning = false
      return { state: 'idle', targetSec, errorFrames: 0, ratio: 1, command: tr.playing ? { kind: 'stop' } : none }
    }
    return idle
  }
}
