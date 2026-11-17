/**
 * DAW-D16b (EP-3): real-time bounce / freeze. Pure, Electron-free.
 *
 * Offline bounce renders faster than real time in a private engine. Some processors cannot do that: real-time-only plugins (they
 * need the live audio clock) and external hardware inserts (the audio leaves the computer and comes back). An insert says so with
 * `realtimeOnly: true` (hardware inserts are always real-time). A track with an active one is bounced in real time automatically;
 * any track may be bounced in real time on request.
 *
 * Latency compensation: a real-time-only insert may report `latencySamples`; a hardware insert carries the round trip measured by
 * the ping test in `hardware.roundTripSamples`. Their sum shifts the captured range later by that many samples, so the bounced
 * audio lines up with the MIDI/audio it came from. The built-in processors' own latency (limiter look-ahead) is compensated inside
 * the engine already, exactly as in the offline render, so it is not counted here.
 */
import type { MusicInsert } from '../audioInserts'
import type { MusicTrack } from './model'

export type BounceMode = 'offline' | 'realtime'
export const BOUNCE_MODES: readonly BounceMode[] = ['offline', 'realtime']
/** Short option labels; the explanation is the control's tooltip (BOUNCE_MODE_TITLE) and the help page. */
export const BOUNCE_MODE_LABEL: Record<BounceMode, string> = {
  offline: 'Offline',
  realtime: 'Real-time'
}
export const BOUNCE_MODE_TITLE =
  'Bounce mode. Offline renders faster than real time. Real-time plays the track through once and records it, for plugins or hardware that cannot render offline.'
/** Short hint under the disabled control when an insert forces real time. */
export const forcedBounceHint = (because: readonly string[]): string => `Real-time required by ${because.join(', ')}`

/** Largest compensation accepted from an insert (2 s at 192 kHz); larger values are treated as not measured. */
export const MAX_COMPENSATION_SAMPLES = 384000

/**
 * The hardware data of an insert: the built-in `hardware` type (R12b-hardware-inserts; param 2 = measured round trip, 0 = not
 * measured) or the older `hardware` object field on any insert.
 */
const hardwareOf = (ins: MusicInsert): { roundTripSamples?: unknown } | null => {
  if (ins.type === 'hardware') {
    const v = Array.isArray(ins.params) ? ins.params[2] : undefined
    return { roundTripSamples: typeof v === 'number' && v >= 1 ? v : undefined }
  }
  const h = ins['hardware']
  return typeof h === 'object' && h !== null && !Array.isArray(h) ? (h as { roundTripSamples?: unknown }) : null
}

const validLatency = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= MAX_COMPENSATION_SAMPLES

const label = (ins: MusicInsert): string => (typeof ins['name'] === 'string' && ins['name'] ? (ins['name'] as string).slice(0, 80) : ins.type)

/** True when this insert can only run in real time (and is not bypassed). */
export function insertNeedsRealtime(ins: MusicInsert): boolean {
  if (ins.bypass) return false
  return ins['realtimeOnly'] === true || hardwareOf(ins) !== null
}

export interface BounceModeChoice {
  mode: BounceMode
  /** The track has inserts that cannot render offline: real-time is used whatever was chosen. */
  forced: boolean
  /** Names of the inserts that force real time (for the dialog). */
  because: string[]
}

/** The mode a bounce of `track` uses when the user picked `chosen`. */
export function chooseBounceMode(track: Pick<MusicTrack, 'inserts'>, chosen: BounceMode): BounceModeChoice {
  const because = (track.inserts ?? []).filter(insertNeedsRealtime).map(label)
  if (because.length > 0) return { mode: 'realtime', forced: true, because }
  return { mode: chosen === 'realtime' ? 'realtime' : 'offline', forced: false, because: [] }
}

export interface BounceLatency {
  /** Samples to shift the captured range later by. */
  samples: number
  /** Hardware inserts without a measured round trip (compensated as 0: the user is told). */
  unmeasured: string[]
}

/** Latency a real-time bounce of `track` compensates (active real-time-only inserts and hardware inserts only). */
export function bounceLatency(track: Pick<MusicTrack, 'inserts'>): BounceLatency {
  let samples = 0
  const unmeasured: string[] = []
  for (const ins of track.inserts ?? []) {
    if (!insertNeedsRealtime(ins)) continue
    const hw = hardwareOf(ins)
    if (hw) {
      if (validLatency(hw.roundTripSamples)) samples += hw.roundTripSamples
      else unmeasured.push(label(ins))
    } else if (validLatency(ins['latencySamples'])) samples += ins['latencySamples'] as number
  }
  return { samples: Math.min(samples, MAX_COMPENSATION_SAMPLES), unmeasured }
}

/**
 * The timeline range the engine captures for a bounce of [startSample, startSample + lengthSamples) with `latency` samples of
 * compensation: the same length, `latency` samples later (audio that went through a latent insert comes out that much late).
 */
export function captureWindow(startSample: number, lengthSamples: number, latency: number): { startSample: number; lengthSamples: number } {
  const l = Number.isInteger(latency) && latency > 0 ? Math.min(latency, MAX_COMPENSATION_SAMPLES) : 0
  return { startSample: startSample + l, lengthSamples }
}
