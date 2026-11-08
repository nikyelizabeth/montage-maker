/** Native monotonic clocks only. Renderer time and transport position are never clock anchors. */
import { MAX_SAMPLE } from './audioGraph'
import { SAMPLE_RATES } from './music/timebase'
export interface MidiClockAnchor { valid: boolean; sample: number; hostTimeNs: number; sampleRate: number; outputLatencySamples: number; nowHostNs: number }
export interface MidiInputTimestamp { deviceTimeSeconds: number; receivedDeviceTimeSeconds: number; receivedHostNs: number }
const whole = (n: number) => Number.isSafeInteger(n) && n >= 0
export function parseMidiClockAnchor(raw: unknown): MidiClockAnchor | null {
  if (!raw || typeof raw !== 'object') return null
  const a = raw as MidiClockAnchor
  if (typeof a.valid !== 'boolean' || !whole(a.sample) || a.sample > MAX_SAMPLE || !whole(a.hostTimeNs) || !whole(a.nowHostNs) || a.nowHostNs < a.hostTimeNs || !whole(a.outputLatencySamples) || !(SAMPLE_RATES as readonly number[]).includes(a.sampleRate)) return null
  return a
}
/** Refuse stale/incompatible timestamps instead of silently stamping receipt or renderer time.
 * Windows JUCE timestamps and callback receipt use the same high-resolution device clock.
 * The 10-second bound is a validity window, not a latency correction. D3 owns take origin/tempo/punch.
 */
export function midiInputSample(packet: MidiInputTimestamp, anchor: MidiClockAnchor): number | null {
  if (!parseMidiClockAnchor(anchor) || !anchor.valid || anchor.nowHostNs - anchor.hostTimeNs > 10e9 || !whole(packet.receivedHostNs)) return null
  const { deviceTimeSeconds: device, receivedDeviceTimeSeconds: receipt } = packet
  if (!Number.isFinite(device) || !Number.isFinite(receipt) || device < 0 || receipt < 0 || Math.abs(device - receipt) > 10) return null
  const eventNs = packet.receivedHostNs + Math.round((device - receipt) * 1e9)
  if (!Number.isSafeInteger(eventNs) || Math.abs(eventNs - anchor.hostTimeNs) > 10e9) return null
  const numerator = BigInt(eventNs - anchor.hostTimeNs) * BigInt(anchor.sampleRate)
  // Round to nearest sample, ties toward +infinity, including samples before the anchor.
  const shifted = numerator + 500000000n
  const rounded = shifted >= 0n ? shifted / 1000000000n : -((-shifted + 999999999n) / 1000000000n)
  const sample = anchor.sample + Number(rounded)
  return Number.isSafeInteger(sample) && Math.abs(sample) <= MAX_SAMPLE ? sample : null
}
