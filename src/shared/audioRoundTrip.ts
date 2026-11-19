// DAW-ASIO2b cp3 (docs/spec/2026-11-09-asio-integration.md §5): measured round-trip latency. Pure and Electron-free.
// The "Measure round trip…" action plays a short known impulse, records it back through a physical loopback cable, and
// cross-correlates the recording with the impulse. The lag of the correlation peak is the round trip in samples (output
// latency + converter + cable + input latency). Without a clear peak the result is "no loopback signal found" and nothing
// is stored. Results are kept per profile (the store lives in the profile's settings) + backend + driver + buffer + rate.

export const NO_LOOPBACK = 'no loopback signal found'

/** The test impulse: a short raised-cosine click followed by a sign-alternating tail, so the correlation peak is sharp. */
export function makeImpulse(length = 64): Float32Array {
  const n = Math.max(8, Math.min(1024, Math.floor(length)))
  const out = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1))
    // Deterministic pseudo-random sign pattern (no Math.random: results must repeat).
    const sign = ((i * 2654435761) >>> 0) % 3 === 0 ? -1 : 1
    out[i] = 0.5 * w * sign
  }
  return out
}

export type RoundTripResult = { ok: true; samples: number; confidence: number } | { ok: false; error: string }

/**
 * Finds `impulse` inside `recorded` (searching lags 0..maxLag). Confidence = peak normalized correlation (0..1) and it must
 * also stand out from the second-best peak outside ±impulse.length. Below `minConfidence` -> NO_LOOPBACK.
 */
export function findRoundTrip(impulse: ArrayLike<number>, recorded: ArrayLike<number>, maxLag = recorded.length - impulse.length, minConfidence = 0.5): RoundTripResult {
  const m = impulse.length
  const last = Math.min(maxLag, recorded.length - m)
  if (m < 2 || last < 0) return { ok: false, error: NO_LOOPBACK }
  let eImp = 0
  for (let i = 0; i < m; i++) eImp += impulse[i]! * impulse[i]!
  if (!(eImp > 0)) return { ok: false, error: NO_LOOPBACK }
  // Running window energy of the recording, for normalization.
  let eWin = 0
  for (let i = 0; i < m; i++) eWin += recorded[i]! * recorded[i]!
  const scores = new Float64Array(last + 1)
  for (let lag = 0; lag <= last; lag++) {
    if (lag > 0) {
      const a = recorded[lag - 1]!, b = recorded[lag + m - 1]!
      eWin = Math.max(0, eWin - a * a + b * b)
    }
    let dot = 0
    for (let i = 0; i < m; i++) dot += impulse[i]! * recorded[lag + i]!
    scores[lag] = eWin > 1e-12 ? dot / Math.sqrt(eImp * eWin) : 0
  }
  let best = 0
  for (let lag = 1; lag <= last; lag++) if (scores[lag]! > scores[best]!) best = lag
  let second = 0
  for (let lag = 0; lag <= last; lag++) if (Math.abs(lag - best) > m && scores[lag]! > second) second = scores[lag]!
  const confidence = scores[best]!
  if (!(confidence >= minConfidence) || second > confidence * 0.8) return { ok: false, error: NO_LOOPBACK }
  return { ok: true, samples: best, confidence: Math.round(confidence * 1000) / 1000 }
}

// 3715c1a: repeated pings (hardware insert). In WASAPI shared mode the return can be lost or shift by tens to hundreds of
// samples between pings (Scarlett evidence 3715c1), so one ping is not trusted: up to PING_ATTEMPTS pings, a value is
// returned only when PING_AGREE of them agree within PING_TOLERANCE samples. Silent pings (no loopback) are counted.
export const PING_ATTEMPTS = 5
export const PING_AGREE = 3
export const PING_TOLERANCE = 1

/** One ping: the measured round trip in samples, or null when nothing came back (silent). */
export type PingSample = number | null
export type PingConsensus =
  | { ok: true; samples: number; attempts: number; silent: number }
  | { ok: false; reason: 'silent' | 'unstable'; error: string; attempts: number; silent: number; min?: number; max?: number }

export const UNSTABLE_PING_ADVICE = 'Use an exclusive-mode or ASIO device for hardware inserts.'

/**
 * Consensus of the pings so far. Returns null while more pings are needed (fewer than PING_ATTEMPTS and no agreement yet),
 * so the caller stops early once PING_AGREE pings agree. The agreed value is the median of the agreeing group.
 * `reason: 'silent'` = no ping heard at all (the caller names the channels); `'unstable'` = heard but no agreement.
 */
export function pingConsensus(pings: readonly PingSample[]): PingConsensus | null {
  const attempts = pings.length
  const heard = pings.filter((p): p is number => typeof p === 'number' && Number.isFinite(p))
  const silent = attempts - heard.length
  let group: number[] = []
  for (const v of heard) {
    const g = heard.filter((x) => Math.abs(x - v) <= PING_TOLERANCE)
    if (g.length > group.length) group = g
  }
  if (group.length >= PING_AGREE) {
    const sorted = [...group].sort((a, b) => a - b)
    return { ok: true, samples: Math.round(sorted[Math.floor(sorted.length / 2)]!), attempts, silent }
  }
  if (attempts < PING_ATTEMPTS) return null
  if (heard.length === 0) return { ok: false, reason: 'silent', error: NO_LOOPBACK, attempts, silent }
  const min = Math.min(...heard), max = Math.max(...heard)
  if (max - min <= PING_TOLERANCE) return { ok: false, reason: 'unstable', error: `Only ${heard.length} of ${attempts} pings came back. ${UNSTABLE_PING_ADVICE}`, attempts, silent, min, max }
  const lost = silent > 0 ? ` ${silent} of ${attempts} pings came back silent.` : ''
  return { ok: false, reason: 'unstable', error: `The round trip changed between measurements (${min}..${max} samples).${lost} ${UNSTABLE_PING_ADVICE}`, attempts, silent, min, max }
}

export interface RoundTripKey { backend: string; driver: string; bufferFrames: number; sampleRate: number }
export interface MeasuredRoundTrip extends RoundTripKey { samples: number; measuredAt: string }

export const roundTripKey = (k: RoundTripKey): string => `${k.backend}|${k.driver.slice(0, 128)}|${k.bufferFrames}|${k.sampleRate}`

const MAX_STORED = 32

/** Validates a stored list read from the profile's settings (untrusted shape). Drops bad rows, keeps the newest 32. */
export function normalizeRoundTrips(v: unknown): MeasuredRoundTrip[] {
  if (!Array.isArray(v)) return []
  const out: MeasuredRoundTrip[] = []
  for (const r of v) {
    if (typeof r !== 'object' || r === null) continue
    const o = r as Record<string, unknown>
    const int = (x: unknown, lo: number, hi: number): number | null => (typeof x === 'number' && Number.isInteger(x) && x >= lo && x <= hi ? x : null)
    const samples = int(o['samples'], 0, 192000), bufferFrames = int(o['bufferFrames'], 1, 16384), sampleRate = int(o['sampleRate'], 8000, 192000)
    if (samples === null || bufferFrames === null || sampleRate === null) continue
    if (typeof o['backend'] !== 'string' || typeof o['driver'] !== 'string' || typeof o['measuredAt'] !== 'string') continue
    out.push({ backend: o['backend'].slice(0, 40), driver: o['driver'].slice(0, 128), bufferFrames, sampleRate, samples, measuredAt: o['measuredAt'].slice(0, 40) })
  }
  return out.slice(-MAX_STORED)
}

/** Stores a successful measurement; replaces the row with the same key. A failed measurement stores nothing. */
export function storeRoundTrip(list: MeasuredRoundTrip[], key: RoundTripKey, r: RoundTripResult, now: Date): MeasuredRoundTrip[] {
  if (!r.ok) return list
  const k = roundTripKey(key)
  const kept = list.filter((x) => roundTripKey(x) !== k)
  return [...kept, { ...key, samples: r.samples, measuredAt: now.toISOString() }].slice(-MAX_STORED)
}

export const findMeasured = (list: MeasuredRoundTrip[], key: RoundTripKey): MeasuredRoundTrip | undefined => list.find((x) => roundTripKey(x) === roundTripKey(key))

/**
 * Recording compensation (spec §5): the measured round trip for the exact backend + driver + buffer + rate wins over the
 * driver-reported input + output latency (drivers often under-report). Null when neither exists (no compensation).
 */
export function compensationSource(measured: MeasuredRoundTrip | undefined, reportedSamples: number | null): { samples: number; source: 'Measured' | 'Reported' } | null {
  if (measured) return { samples: measured.samples, source: 'Measured' }
  if (reportedSamples !== null && Number.isFinite(reportedSamples)) return { samples: Math.max(0, Math.round(reportedSamples)), source: 'Reported' }
  return null
}
