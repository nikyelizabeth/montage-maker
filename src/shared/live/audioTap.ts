/**
 * Live audio tap (LIVE-scenes-sources). A bounded, drop-on-full block queue between the audio producer (mic/system capture, or the
 * shared mixer's output) and the Live encoder. `push` NEVER waits, allocates beyond its fixed capacity or blocks the producer: when the
 * queue is full the oldest block is dropped and counted, so a slow encoder can never stall the real-time audio side.
 * Pure, Electron-free; per-channel mute/gain/sync-offset are applied on read by the consumer through `applyTapSettings`.
 */
import { clampGainDb, clampSyncMs } from './scene'

export interface TapBlock { samples: Float32Array; sampleRate: number }

export class LiveAudioTap {
  private readonly slots: (TapBlock | undefined)[]
  private head = 0
  private count = 0
  private droppedBlocks = 0

  readonly capacity: number

  constructor(capacity = 32) {
    this.capacity = capacity
    this.slots = new Array<TapBlock | undefined>(Math.max(1, Math.floor(capacity)))
  }

  /** Producer side: O(1), never blocks. Returns false when an old block had to be dropped to make room. */
  push(block: TapBlock): boolean {
    const cap = this.slots.length
    let ok = true
    if (this.count === cap) { this.head = (this.head + 1) % cap; this.count--; this.droppedBlocks++; ok = false }
    this.slots[(this.head + this.count) % cap] = block
    this.count++
    return ok
  }

  /** Consumer side: oldest block or null. */
  pop(): TapBlock | null {
    if (this.count === 0) return null
    const b = this.slots[this.head] ?? null
    this.slots[this.head] = undefined
    this.head = (this.head + 1) % this.slots.length
    this.count--
    return b
  }

  get length(): number { return this.count }
  get dropped(): number { return this.droppedBlocks }
}

export interface TapSettings { muted: boolean; gainDb: number; syncMs: number }
export const defaultTapSettings = (): TapSettings => ({ muted: false, gainDb: 0, syncMs: 0 })

/** Linear gain for a settings object (muted = 0); gain is clamped to the same range the model validates. */
export function tapLinearGain(s: TapSettings): number {
  return s.muted ? 0 : Math.pow(10, clampGainDb(s.gainDb) / 20)
}

/** Sync offset in whole samples at `sampleRate` (positive = delay the audio). */
export function tapSyncSamples(s: TapSettings, sampleRate: number): number {
  return Math.round((clampSyncMs(s.syncMs) / 1000) * sampleRate)
}

/** Peak (0..1+) of a block for the meter; empty block = 0. */
export function blockPeak(samples: Float32Array): number {
  let p = 0
  for (let i = 0; i < samples.length; i++) { const a = Math.abs(samples[i]!); if (a > p) p = a }
  return p
}
