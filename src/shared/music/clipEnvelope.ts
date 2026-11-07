/**
 * MX-3: clip gain envelope. A list of points `{ at, db }` (`at` = samples from the clip's own start, `db` in
 * MIN_GAIN_DB..MAX_GAIN_DB) that shapes one clip's level over time. It is separate from the clip's scalar gain, from the
 * track fader and from automation: the playing level is `clipGain * envelope(k) * fade(k)`, then the track chain.
 *
 * Rule (shared by live playback and offline render, which both run the native clip mixer): linear interpolation of the
 * LINEAR gain between neighbouring points; before the first point the first value holds, after the last point the last holds.
 * No envelope (field absent) = unity, byte-identical to files made before MX-3.
 */
/** Same floor as `MIN_GAIN_DB` in model.ts (kept local so this module has no import cycle with the model). */
const MIN_GAIN_DB = -96

export interface EnvPoint { at: number; db: number }
/** Highest envelope level: +12 dB, the engine's per-clip gain ceiling (linear 4). */
export const ENV_MAX_DB = 12
/** Points per clip; the native engine stores them in a fixed array (audio thread never allocates). */
export const MAX_ENV_POINTS = 64

const dbToLinear = (db: number): number => Math.pow(10, db / 20)

/** Validates a point list against a clip length: ascending `at` (equal allowed for a step), inside 0..length, dB in range. */
export function checkEnvelope(points: unknown, clipLength: number): string | null {
  if (!Array.isArray(points)) return 'envelope must be a list'
  if (points.length === 0 || points.length > MAX_ENV_POINTS) return 'envelope needs 1 to ' + MAX_ENV_POINTS + ' points'
  let prev = 0
  for (const p of points as unknown[]) {
    if (typeof p !== 'object' || p === null) return 'bad envelope point'
    const { at, db } = p as Record<string, unknown>
    if (typeof at !== 'number' || !Number.isInteger(at) || at < 0 || at > clipLength) return 'envelope point outside the clip'
    if (at < prev) return 'envelope points must be in time order'
    if (typeof db !== 'number' || !Number.isFinite(db) || db < MIN_GAIN_DB || db > ENV_MAX_DB) return 'envelope level out of range'
    prev = at
  }
  return null
}

/** Reads a clip's stored envelope defensively (hand-edited file): a bad one is treated as absent, never thrown on. */
export function readEnvelope(raw: unknown, clipLength: number): EnvPoint[] | undefined {
  if (raw === undefined || checkEnvelope(raw, clipLength) !== null) return undefined
  return (raw as EnvPoint[]).map((p) => ({ at: p.at, db: p.db }))
}

/** Linear gain of the envelope at sample `k` of the clip (the reference rule; the native mixer implements the same). */
export function envelopeGainAt(points: readonly EnvPoint[], k: number): number {
  const first = points[0]
  if (!first || k <= first.at) return first ? dbToLinear(first.db) : 1
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    if (k < b.at) {
      const ga = dbToLinear(a.db)
      const gb = dbToLinear(b.db)
      return ga + ((gb - ga) * (k - a.at)) / (b.at - a.at)
    }
  }
  return dbToLinear(points[points.length - 1].db)
}

/**
 * The envelope of the part [from, to) of a clip, re-based so 0 is `from` (split and trim). Edge points are added with the
 * interpolated level so the sound inside the kept part does not change. Returns undefined when nothing is left to say.
 */
export function sliceEnvelope(points: readonly EnvPoint[] | undefined, from: number, to: number): EnvPoint[] | undefined {
  if (!points || points.length === 0 || to <= from) return undefined
  const dbAt = (k: number): number => {
    const g = envelopeGainAt(points, k)
    return g <= 0 ? MIN_GAIN_DB : Math.min(ENV_MAX_DB, Math.max(MIN_GAIN_DB, 20 * Math.log10(g)))
  }
  const inner = points.filter((p) => p.at > from && p.at < to).map((p) => ({ at: p.at - from, db: p.db }))
  const out = [{ at: 0, db: dbAt(from) }, ...inner, { at: to - from, db: dbAt(to - 1) }]
  return out.length > MAX_ENV_POINTS ? out.slice(0, MAX_ENV_POINTS - 1).concat(out[out.length - 1]) : out
}

/** Native graph form: `[[frame, linearGain], ...]` rounded to 6 decimals (deterministic JSON). */
export function envelopeToGraph(points: readonly EnvPoint[]): Array<[number, number]> {
  return points.map((p) => [p.at, Math.round(dbToLinear(p.db) * 1e6) / 1e6])
}
