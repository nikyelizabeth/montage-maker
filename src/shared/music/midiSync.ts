// MIDI clock + MIDI Time Code sync (ST6). Pure, allocation-light, no I/O, no Electron.
// Raw bytes in / bytes out so it sits on top of the 1.6.7 MIDI device layer (docs/spec/2026-11-06-midi-ports.md);
// the caller supplies timestamps (seconds on one monotonic clock, see src/shared/midiClock.ts).
// Chase behaviour: docs/help/music/controllers.md (MIDI clock and MTC).
import { clampTempo, type TempoSyncBackend } from './tempoSync'

export const MIDI_CLOCK = 0xf8
export const MIDI_START = 0xfa
export const MIDI_CONTINUE = 0xfb
export const MIDI_STOP = 0xfc
export const MIDI_SPP = 0xf2
export const MIDI_QUARTER_FRAME = 0xf1
export const PPQN = 24
/** One song-position unit = a MIDI beat = a 16th note = 6 clock ticks. */
export const TICKS_PER_SPP = 6

export type SyncRole = 'leader' | 'follower'
export type MidiClockMessage = { t: number; bytes: number[] }

// ---------------------------------------------------------------- clock leader

/** Generates 24 ppqn clock plus start/stop/continue/SPP. Tempo changes are phase continuous. */
export class MidiClockLeader {
  private bpm = 120
  private next = 0
  private running = false
  private tick = 0 // ticks since song start
  get tempo(): number { return this.bpm }
  get positionTicks(): number { return this.tick }
  get isRunning(): boolean { return this.running }
  setTempo(bpm: number): void { this.bpm = clampTempo(bpm) }
  private period(): number { return 60 / (PPQN * this.bpm) }
  /** Song position in 16ths (14-bit), emitted before Continue when not at zero. */
  sppMessage(t: number): MidiClockMessage {
    const s = Math.min(0x3fff, Math.floor(this.tick / TICKS_PER_SPP))
    return { t, bytes: [MIDI_SPP, s & 0x7f, (s >> 7) & 0x7f] }
  }
  start(t: number): MidiClockMessage[] {
    this.tick = 0; this.running = true; this.next = t
    return [{ t, bytes: [MIDI_START] }]
  }
  /** Resume from the current position (sends SPP first so followers can chase). */
  resume(t: number): MidiClockMessage[] {
    this.running = true; this.next = t
    return [this.sppMessage(t), { t, bytes: [MIDI_CONTINUE] }]
  }
  stop(t: number): MidiClockMessage[] { this.running = false; return [{ t, bytes: [MIDI_STOP] }] }
  locate(tick: number): void { this.tick = Math.max(0, Math.floor(tick)) }
  /** Clock ticks due up to and including time `until`. */
  advance(until: number): MidiClockMessage[] {
    const out: MidiClockMessage[] = []
    while (this.running && this.next <= until) {
      out.push({ t: this.next, bytes: [MIDI_CLOCK] })
      this.tick++
      this.next += this.period()
    }
    return out
  }
}

// -------------------------------------------------------------- clock follower

/**
 * Follows incoming clock. Tempo is a trimmed mean over the last WINDOW tick intervals, so single late/early
 * packets (USB/driver jitter) do not move it; a tempo step is picked up within one window.
 * Position: Start resets to 0, SPP sets it, Continue resumes, Stop freezes. Ticks while stopped are ignored.
 */
export class MidiClockFollower implements TempoSyncBackend {
  readonly id = 'midi-clock'
  static readonly WINDOW = 24
  private enabled = false
  private readonly intervals: number[] = []
  private lastT = -1
  private bpm = 120
  private tick = 0
  private tickT = 0
  private running = false
  /** Number of clock-position jumps (SPP while running) for diagnostics. */
  chaseCount = 0

  setEnabled(on: boolean): void { this.enabled = on; if (!on) { this.running = false; this.intervals.length = 0; this.lastT = -1 } }
  peerCount(): number { return this.enabled && this.lastT >= 0 ? 1 : 0 }
  tempo(): number { return this.bpm }
  get isRunning(): boolean { return this.running }
  get positionTicks(): number { return this.tick }
  requestTempo(): void { /* a follower never drives tempo */ }

  beatAt(t: number): number {
    const base = this.tick / PPQN
    if (!this.running) return base
    // Extrapolate at most one tick past the last received tick so a stalled cable cannot run away.
    const dt = Math.min(Math.max(0, t - this.tickT), (60 / (PPQN * this.bpm)) * 2)
    return base + (dt * this.bpm) / 60
  }
  phaseAt(t: number, quantum = 4): number { return ((this.beatAt(t) % quantum) + quantum) % quantum }

  /** Feed one complete realtime/system message (1-3 bytes) with its timestamp in seconds. */
  onMessage(bytes: ArrayLike<number>, t: number): void {
    if (!this.enabled || bytes.length === 0) return
    switch (bytes[0]) {
      case MIDI_CLOCK: this.onTick(t); break
      case MIDI_START: this.tick = 0; this.running = true; this.tickT = t; this.lastT = -1; break
      case MIDI_CONTINUE: this.running = true; this.tickT = t; this.lastT = -1; break
      case MIDI_STOP: this.running = false; break
      case MIDI_SPP:
        if (bytes.length >= 3) {
          this.tick = (((bytes[2] & 0x7f) << 7) | (bytes[1] & 0x7f)) * TICKS_PER_SPP
          this.tickT = t
          if (this.running) this.chaseCount++
        }
        break
    }
  }

  private onTick(t: number): void {
    if (this.lastT >= 0) {
      const dt = t - this.lastT
      // Reject impossible intervals (cable pull, tempo outside 20-999 bpm); they restart smoothing.
      if (dt > 0 && dt <= 60 / (PPQN * 20) * 4) {
        this.intervals.push(dt)
        if (this.intervals.length > MidiClockFollower.WINDOW) this.intervals.shift()
        const m = trimmedMean(this.intervals)
        if (m > 0) this.bpm = clampTempo(60 / (PPQN * m))
      } else if (dt > 0) this.intervals.length = 0
    }
    this.lastT = t
    if (this.running) { this.tick++; this.tickT = t }
  }
}

/** Mean after dropping the highest and lowest ~12% (at least one each side once there are 8+ samples). */
export function trimmedMean(xs: readonly number[]): number {
  const n = xs.length
  if (n === 0) return 0
  const s = [...xs].sort((a, b) => a - b)
  const k = n >= 8 ? Math.max(1, Math.floor(n / 8)) : 0
  let sum = 0
  for (let i = k; i < n - k; i++) sum += s[i]
  return sum / (n - 2 * k)
}

// ------------------------------------------------------------------------ MTC

export type MtcRate = 24 | 25 | 29.97 | 30
const RATE_CODE: Record<MtcRate, number> = { 24: 0, 25: 1, 29.97: 2, 30: 3 }
const CODE_RATE: MtcRate[] = [24, 25, 29.97, 30]
export interface Timecode { hours: number; minutes: number; seconds: number; frames: number; rate: MtcRate }

const nominal = (r: MtcRate): number => (r === 29.97 ? 30 : r)
const isDrop = (r: MtcRate): boolean => r === 29.97

/** Frame count since 00:00:00:00 (drop-frame aware for 29.97). */
export function timecodeToFrames(tc: Timecode): number {
  const fps = nominal(tc.rate)
  const total = (tc.hours * 3600 + tc.minutes * 60 + tc.seconds) * fps + tc.frames
  if (!isDrop(tc.rate)) return total
  const totalMinutes = tc.hours * 60 + tc.minutes
  return total - 2 * (totalMinutes - Math.floor(totalMinutes / 10))
}

export function framesToTimecode(frames: number, rate: MtcRate): Timecode {
  const fps = nominal(rate)
  let f = Math.max(0, Math.floor(frames))
  if (isDrop(rate)) {
    const per10 = 17982 // frames in 10 minutes at 29.97 DF
    const d = Math.floor(f / per10)
    const m = f % per10
    f += 18 * d + (m > 1 ? 2 * Math.floor((m - 2) / 1798) : 0)
  }
  return {
    hours: Math.floor(f / (fps * 3600)) % 24,
    minutes: Math.floor(f / (fps * 60)) % 60,
    seconds: Math.floor(f / fps) % 60,
    frames: f % fps,
    rate
  }
}

export function timecodeSeconds(tc: Timecode): number { return timecodeToFrames(tc) / (isDrop(tc.rate) ? 30000 / 1001 : tc.rate) }
export function secondsToTimecode(sec: number, rate: MtcRate): Timecode {
  return framesToTimecode(Math.round(Math.max(0, sec) * (isDrop(rate) ? 30000 / 1001 : rate)), rate)
}

/** The 8 quarter-frame messages (0xF1 dd) describing `tc`; send one every quarter frame (2 frames per full cycle). */
export function encodeQuarterFrames(tc: Timecode): number[][] {
  const code = RATE_CODE[tc.rate]
  const nib = [
    tc.frames & 0xf, (tc.frames >> 4) & 0x1,
    tc.seconds & 0xf, (tc.seconds >> 4) & 0x3,
    tc.minutes & 0xf, (tc.minutes >> 4) & 0x3,
    tc.hours & 0xf, ((tc.hours >> 4) & 0x1) | (code << 1)
  ]
  return nib.map((d, i) => [MIDI_QUARTER_FRAME, (i << 4) | d])
}

/** Universal real-time full-frame SysEx: F0 7F <dev> 01 01 hr mn sc fr F7 (locate without running). */
export function encodeFullFrame(tc: Timecode, deviceId = 0x7f): number[] {
  return [0xf0, 0x7f, deviceId & 0x7f, 0x01, 0x01, (RATE_CODE[tc.rate] << 5) | tc.hours, tc.minutes, tc.seconds, tc.frames, 0xf7]
}
export function decodeFullFrame(b: ArrayLike<number>): Timecode | null {
  if (b.length !== 10 || b[0] !== 0xf0 || b[1] !== 0x7f || b[3] !== 0x01 || b[4] !== 0x01 || b[9] !== 0xf7) return null
  const rate = CODE_RATE[(b[5] >> 5) & 3]
  const tc: Timecode = { hours: b[5] & 0x1f, minutes: b[6], seconds: b[7], frames: b[8], rate }
  return validTimecode(tc) ? tc : null
}
export function validTimecode(tc: Timecode): boolean {
  return tc.hours < 24 && tc.minutes < 60 && tc.seconds < 60 && tc.frames < nominal(tc.rate)
}

/**
 * Assembles quarter frames into a timecode. Pieces must arrive 0..7 (forward) or 7..0 (reverse); any gap
 * discards the partial set. A completed forward set describes the time 2 frames earlier, so the result is
 * advanced by 2 frames to be valid at the final piece. Direction is reported (+1 / -1).
 */
export class MtcDecoder {
  private readonly nib = new Array<number>(8).fill(0)
  private expect = 0
  private dir: 1 | -1 = 1
  private started = false
  /** Full sets completed, and sets discarded because of a gap (diagnostics). */
  completed = 0
  dropped = 0
  last: (Timecode & { dir: 1 | -1 }) | null = null

  reset(): void { this.started = false; this.expect = 0 }

  /** Returns a timecode when a set completes, else null. `data` is the byte after 0xF1. */
  onQuarterFrame(data: number): (Timecode & { dir: 1 | -1 }) | null {
    const piece = (data >> 4) & 7
    if (!this.started) {
      if (piece === 0) { this.dir = 1; this.started = true } else if (piece === 7) { this.dir = -1; this.started = true } else { this.dropped++; return null }
    } else if (piece !== this.expect) {
      this.dropped++
      this.started = false
      if (piece === 0) { this.dir = 1; this.started = true } else if (piece === 7) { this.dir = -1; this.started = true } else return null
    }
    this.nib[piece] = data & 0xf
    this.expect = this.dir === 1 ? piece + 1 : piece - 1
    const done = this.dir === 1 ? piece === 7 : piece === 0
    if (!done) return null
    this.expect = this.dir === 1 ? 0 : 7
    const n = this.nib
    const rate = CODE_RATE[(n[7] >> 1) & 3]
    const tc: Timecode = {
      frames: n[0] | (n[1] << 4), seconds: n[2] | (n[3] << 4), minutes: n[4] | (n[5] << 4),
      hours: n[6] | ((n[7] & 1) << 4), rate
    }
    if (!validTimecode(tc)) { this.dropped++; this.started = false; return null }
    this.completed++
    const shifted = this.dir === 1 ? framesToTimecode(timecodeToFrames(tc) + 2, rate) : tc
    this.last = { ...shifted, dir: this.dir }
    return this.last
  }
}

/** Follows MTC: tracks locked/lost state and the extrapolated position in seconds. */
export class MtcFollower {
  /** Lock is lost if no quarter frame arrives for this long (seconds). */
  static readonly TIMEOUT = 0.25
  private readonly dec = new MtcDecoder()
  private anchorSec = 0
  private anchorT = 0
  private lastQf = -Infinity
  private rate: MtcRate = 30
  private dir = 1
  enabled = false

  get decoder(): MtcDecoder { return this.dec }
  locked(t: number): boolean { return this.enabled && this.lastQf > -Infinity && t - this.lastQf <= MtcFollower.TIMEOUT }
  setEnabled(on: boolean): void { this.enabled = on; if (!on) { this.dec.reset(); this.lastQf = -Infinity } }

  onMessage(bytes: ArrayLike<number>, t: number): void {
    if (!this.enabled) return
    if (bytes[0] === MIDI_QUARTER_FRAME && bytes.length >= 2) {
      if (t - this.lastQf > MtcFollower.TIMEOUT) this.dec.reset()
      this.lastQf = t
      const tc = this.dec.onQuarterFrame(bytes[1])
      if (tc) { this.anchorSec = timecodeSeconds(tc); this.anchorT = t; this.rate = tc.rate; this.dir = tc.dir }
    } else if (bytes[0] === 0xf0) {
      const tc = decodeFullFrame(bytes)
      if (tc) { this.anchorSec = timecodeSeconds(tc); this.anchorT = t; this.rate = tc.rate; this.dec.reset(); this.lastQf = -Infinity }
    }
  }

  /** Position in seconds at host time t; frozen when the lock is lost (full-frame locates stay put). */
  positionAt(t: number): number {
    return this.locked(t) ? this.anchorSec + this.dir * (t - this.anchorT) : this.anchorSec
  }
  frameRate(): MtcRate { return this.rate }
}
