/**
 * Live audio inputs (LIVE-scenes-sources-ui cp3). Pure, Electron-free fan-in between real capture producers (mic via getUserMedia,
 * later system audio / the shared mixer output) and one `LiveAudioTap` per source. `feed` never waits: it pushes into the bounded
 * drop-on-full tap and updates a peak meter in O(block). Audio lives in memory only; nothing here writes to disk or to any cache.
 *
 * Protected-content guard: audio that is DERIVED from protected media (`origin: 'mixer'` / 'system' while protected content is
 * active) is refused, so it can never reach the Live encoder or its meters. A microphone is the user's own live signal and is allowed.
 */
import { blockPeak, defaultTapSettings, LiveAudioTap, tapLinearGain, type TapSettings } from './audioTap'

export type LiveAudioOrigin = 'mic' | 'system' | 'mixer'

export interface LiveMeter { peak: number; held: number; dropped: number }

/** Returns a user-facing refusal when `origin` may not feed Live right now, else null. */
export function liveAudioGuard(origin: LiveAudioOrigin, protectedContentActive: boolean): string | null {
  if (origin !== 'mic' && protectedContentActive) {
    return 'Protected media is open, so system and project audio are not available to Live. Use a microphone.'
  }
  return null
}

interface Entry { tap: LiveAudioTap; settings: TapSettings; peak: number; held: number }

export class LiveAudioInputs {
  private readonly entries = new Map<string, Entry>()
  private protectedActive = false

  private readonly tapCapacity: number
  private readonly holdDecay: number

  constructor(tapCapacity = 32, holdDecay = 0.92) {
    this.tapCapacity = tapCapacity
    this.holdDecay = holdDecay
  }

  setProtectedContentActive(v: boolean): void {
    this.protectedActive = v
    if (v) for (const e of this.entries.values()) while (e.tap.pop()) { /* discard buffered audio that may be derived */ }
  }

  setSettings(sourceId: string, s: Partial<TapSettings>): void {
    const e = this.entry(sourceId)
    e.settings = { ...e.settings, ...s }
  }

  /** Producer entry point. Returns an error string when refused, else null. Never blocks. */
  feed(sourceId: string, origin: LiveAudioOrigin, samples: Float32Array, sampleRate: number): string | null {
    const bad = liveAudioGuard(origin, this.protectedActive)
    if (bad) return bad
    const e = this.entry(sourceId)
    e.tap.push({ samples, sampleRate })
    const p = blockPeak(samples) * tapLinearGain(e.settings)
    e.peak = p
    e.held = Math.max(p, e.held * this.holdDecay)
    return null
  }

  meter(sourceId: string): LiveMeter {
    const e = this.entries.get(sourceId)
    return e ? { peak: e.peak, held: e.held, dropped: e.tap.dropped } : { peak: 0, held: 0, dropped: 0 }
  }

  tap(sourceId: string): LiveAudioTap { return this.entry(sourceId).tap }

  remove(sourceId: string): void { this.entries.delete(sourceId) }

  private entry(id: string): Entry {
    let e = this.entries.get(id)
    if (!e) { e = { tap: new LiveAudioTap(this.tapCapacity), settings: defaultTapSettings(), peak: 0, held: 0 }; this.entries.set(id, e) }
    return e
  }
}
