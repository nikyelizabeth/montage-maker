/**
 * DAW-D10 checkpoint 5: pure sampler zone selection (multisample key ranges, velocity layers, round-robin).
 * No I/O, no project format change. Output feeds SamplerVoiceParams (rootNote, startOffset, gain) built by the caller.
 *
 * Rules:
 *  - A zone matches when lowNote <= note <= highNote and lowVel <= velocity <= highVel (all inclusive, clamped 0..127; velocity 0 never plays).
 *  - Among matches, the group with the highest `rrGroup` count cycles: matches are ordered by (rrIndex, original order) and the
 *    caller-owned counter picks `counter % matches.length`. Counter is per (lowNote..highNote, velocity layer) key from `rrKey`.
 *  - Deterministic: same zones + same counter => same zone. Unknown/invalid zones are dropped, never throw.
 */

export interface SamplerZone {
  id: string
  lowNote: number
  highNote: number
  lowVel: number
  highVel: number
  rootNote: number
  /** Optional round-robin position inside the matching set (default 0 = original order). */
  rrIndex?: number
}

function clampInt(v: unknown, lo: number, hi: number, def: number): number {
  if (typeof v !== 'number' || Number.isNaN(v)) return def
  return Math.min(hi, Math.max(lo, Math.round(v)))
}

export function normalizeZones(zones: readonly SamplerZone[]): SamplerZone[] {
  const out: SamplerZone[] = []
  for (const z of zones ?? []) {
    if (!z || typeof z.id !== 'string' || z.id === '') continue
    const lowNote = clampInt(z.lowNote, 0, 127, 0)
    const highNote = clampInt(z.highNote, 0, 127, 127)
    const lowVel = clampInt(z.lowVel, 1, 127, 1)
    const highVel = clampInt(z.highVel, 1, 127, 127)
    if (lowNote > highNote || lowVel > highVel) continue
    out.push({ id: z.id, lowNote, highNote, lowVel, highVel, rootNote: clampInt(z.rootNote, 0, 127, 60), rrIndex: clampInt(z.rrIndex, 0, 1023, 0) })
  }
  return out
}

/** All zones that sound for this note and velocity, in round-robin order. */
export function matchingZones(zones: readonly SamplerZone[], note: number, velocity: number): SamplerZone[] {
  const n = clampInt(note, 0, 127, 60)
  const v = clampInt(velocity, 0, 127, 0)
  if (v === 0) return []
  return normalizeZones(zones)
    .map((z, i) => ({ z, i }))
    .filter(({ z }) => z.lowNote <= n && n <= z.highNote && z.lowVel <= v && v <= z.highVel)
    .sort((a, b) => (a.z.rrIndex ?? 0) - (b.z.rrIndex ?? 0) || a.i - b.i)
    .map(({ z }) => z)
}

/** Stable key identifying one round-robin cycle: same key => same counter. */
export function rrKey(zones: readonly SamplerZone[], note: number, velocity: number): string {
  return matchingZones(zones, note, velocity).map((z) => z.id).join('|')
}

/** Pick the zone for the nth trigger of this cycle (counter starts at 0). Returns null when nothing matches. */
export function pickZone(zones: readonly SamplerZone[], note: number, velocity: number, counter: number): SamplerZone | null {
  const m = matchingZones(zones, note, velocity)
  if (m.length === 0) return null
  const c = Math.max(0, Math.floor(Number.isFinite(counter) ? counter : 0))
  return m[c % m.length]
}

/** Velocity (1..127) to linear gain 0..1 using a fixed squared curve; 127 is exactly unity. */
export function velocityGain(velocity: number): number {
  const v = clampInt(velocity, 0, 127, 0)
  const x = v / 127
  return v === 127 ? 1 : x * x
}
