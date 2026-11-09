import type { TempoMap } from './timebase'
import { counterBars } from './arrangementView'

/** Pure text formatting for the Music Studio transport LCD (presentation only; no timing logic). */

export function formatPosition(samples: number, sampleRate: number): string {
  const sec = sampleRate > 0 ? samples / sampleRate : 0
  const m = Math.floor(sec / 60)
  const s = sec - m * 60
  return `${m}:${s.toFixed(2).padStart(5, '0')}`
}

const sigAtBar = (map: TempoMap, bar: number): { num: number; den: number } => {
  let s = { num: 4, den: 4 }
  for (const e of map.data.sig ?? []) if (e.bar <= bar) s = { num: e.num, den: e.den }
  return s
}

/** "043|3|346" for a sample position, or the plain time when the project has no tempo map. */
export function rangeText(samples: number, sampleRate: number, map: TempoMap | null): string {
  if (!map) return formatPosition(samples, sampleRate)
  const c = counterBars(samples / sampleRate * map.sr, map)
  return `${c.bar}|${c.beat}|${c.tick}`
}

/** Loop length as bars|beats|ticks (the span between two positions), e.g. "003|3|310". */
export function lengthText(start: number, end: number, sampleRate: number, map: TempoMap): string {
  const t = Math.max(0, Math.round(map.samplesToTicks(end / sampleRate * map.sr) - map.samplesToTicks(start / sampleRate * map.sr)))
  const sig = sigAtBar(map, map.samplesToBbt(Math.max(0, start / sampleRate * map.sr)).bar)
  const perBeat = Math.round(480 * 4 / sig.den)
  const perBar = perBeat * sig.num
  return `${String(Math.floor(t / perBar)).padStart(3, '0')}|${Math.floor((t % perBar) / perBeat)}|${String(t % perBeat).padStart(3, '0')}`
}

/** "BPM · 4/4 · C minor": the signature at the playhead; the key only when the project has one. */
export function tempoCaption(map: TempoMap | null, seconds: number): string {
  if (!map) return 'BPM'
  const sig = sigAtBar(map, map.samplesToBbt(Math.max(0, seconds * map.sr)).bar)
  const key = map.data.key
  return `BPM · ${sig.num}/${sig.den}${key ? ` · ${key}` : ''}`
}

/** Transport level meter (MainV3 strip under the transport): METER_BARS bars over METER_FLOOR_DB..0 dBFS. */
export const METER_BARS = 12
export const METER_FLOOR_DB = -60
/** Lit bars for an output peak in dBFS: 0 when silent or at/below the floor, every bar at 0 dBFS and above, equal dB steps between. */
export function meterLitBars(db: number, bars = METER_BARS, floorDb = METER_FLOOR_DB): number {
  if (!Number.isFinite(db) || db <= floorDb) return 0
  return Math.max(0, Math.min(bars, Math.ceil(((db - floorDb) / -floorDb) * bars)))
}
/** Colour zone of bar `i` (0-based): the lower 7 are 'low' (teal), the next 3 'mid' (amber), the top 2 'high' (purple). */
export function meterBarZone(i: number, bars = METER_BARS): 'low' | 'mid' | 'high' {
  const f = (i + 1) / bars
  return f <= 7 / 12 ? 'low' : f <= 10 / 12 ? 'mid' : 'high'
}
