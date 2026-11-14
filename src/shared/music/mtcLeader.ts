/**
 * ST6c cp3: MTC leader generator (pure). From the transport playhead (timeline seconds) + the project start offset it
 * produces the MTC a follower expects: quarter frames (0xF1 dd, one every quarter frame, 8 per 2-frame cycle starting on
 * an even frame) while playing, and one full-frame SysEx on a locate. Each message carries the timecode-time (seconds
 * since midnight) at which it is due; the sender (MtcLeaderPump, main) converts that to the service host clock and sends
 * it through the MIDI output worker (`midiOutputSystem`). No IO, no timers.
 */
import { encodeFullFrame, encodeQuarterFrames, framesToTimecode, type MtcRate } from './midiSync'
import type { LtcRateId } from '../ltcProtocol'
import { frameCountSeconds } from './timecodeChase'

export interface MtcMessage { bytes: number[]; atSec: number }

/** MTC has 4 rate codes: 23.976 is sent as 24 and 29.97 non-drop as 30 (the usual practice); frame timing stays real. */
export function mtcRateFor(rate: LtcRateId): { mtc: MtcRate; fps: number } {
  switch (rate) {
    case 0: return { mtc: 24, fps: 24000 / 1001 }
    case 1: return { mtc: 24, fps: 24 }
    case 2: return { mtc: 25, fps: 25 }
    case 3: return { mtc: 29.97, fps: 30000 / 1001 }
    case 4: return { mtc: 30, fps: 30000 / 1001 }
    default: return { mtc: 30, fps: 30 }
  }
}

export class MtcLeader {
  private readonly mtc: MtcRate
  private readonly fps: number
  private readonly offsetSec: number
  /** Last quarter-frame index sent (timecode quarter frames since midnight); null = not running. */
  private lastQ: number | null = null

  constructor(rate: LtcRateId, startOffsetFrames: number) {
    const r = mtcRateFor(rate)
    this.mtc = r.mtc; this.fps = r.fps
    this.offsetSec = frameCountSeconds(startOffsetFrames, rate)
  }

  /** A locate (or play start): one full frame for the new position; quarter frames restart from there. */
  locate(timelineSec: number): MtcMessage {
    const tcSec = Math.max(0, timelineSec) + this.offsetSec
    const frame = Math.floor(tcSec * this.fps + 1e-9)
    // Quarter frames resume on the next cycle boundary (piece 0 of an even frame) at or after the new position.
    this.lastQ = Math.ceil((frame * 4) / 8) * 8 - 1
    return { bytes: encodeFullFrame(framesToTimecode(frame, this.mtc)), atSec: frame / this.fps }
  }

  stop(): void { this.lastQ = null }

  /** Start offset in seconds: a message's timeline time is `atSec - offsetSeconds`. */
  get offsetSeconds(): number { return this.offsetSec }
  get running(): boolean { return this.lastQ !== null }

  /** Quarter frames due up to the playhead (timeline seconds), in order. Starts with `locate` when not running. */
  advance(timelineSec: number): MtcMessage[] {
    const tcSec = Math.max(0, timelineSec) + this.offsetSec
    const out: MtcMessage[] = []
    const upTo = Math.floor(tcSec * this.fps * 4 + 1e-9)
    if (this.lastQ === null) return out
    for (let q = this.lastQ + 1; q <= upTo; q++) {
      const piece = q % 8
      const pairFrame = Math.floor(q / 8) * 2
      out.push({ bytes: encodeQuarterFrames(framesToTimecode(pairFrame, this.mtc))[piece]!, atSec: q / (4 * this.fps) })
    }
    if (upTo > this.lastQ) this.lastQ = upTo
    return out
  }
}
