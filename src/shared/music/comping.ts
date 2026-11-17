/**
 * Takes, take lanes, comps and auto-crossfades (DAW-C4). Pure data and logic: no audio is read, mixed or rendered here
 * (rendering of crossfades is DAW-C8 / DAW-B8). Stored on the music section as optional keys `takes`, `takeLanes` and
 * `comps`; unknown keys inside each object are kept (the index signatures below), as everywhere in the music section.
 *
 * A take references its audio source BY ID (a `MusicSource` in `sources`) and a time range. It never carries a path.
 * A comp is an ordered list of regions on one track, each region naming a take and a timeline range inside that take.
 */
import { isMusicId, isObj, isSample } from './check'
import { sourcesOf } from './sources'
import type { TakeRange } from './punch'

export const COMP_CAPS = { takes: 4096, lanes: 256, comps: 256, regions: 8192, fadeMax: 11_520_000 } as const

export const FADE_CURVES = ['linear', 'equalPower'] as const
export type FadeCurve = (typeof FADE_CURVES)[number]

export interface MusicTake {
  id: string
  /** `MusicSource.id` (never a path). */
  sourceId: string
  /** Samples into the source where the take starts. */
  sourceStart: number
  /** Timeline position in samples. */
  start: number
  /** Samples. */
  length: number
  [unknown: string]: unknown
}

/** A playlist: the takes recorded or imported for one track, in the order they were made. */
export interface TakeLane {
  id: string
  trackId: string
  takeIds: string[]
  [unknown: string]: unknown
}

export interface CompRegion {
  takeId: string
  /** Timeline samples, end exclusive. Must lie inside the take's range. */
  start: number
  end: number
  [unknown: string]: unknown
}

export interface Comp {
  id: string
  trackId: string
  /** Sorted by start; regions never overlap (touching regions are allowed). */
  regions: CompRegion[]
  /** Samples of the automatic crossfade at each comp edge where the take changes. 0: none. */
  fadeLength: number
  fadeCurve: FadeCurve
  [unknown: string]: unknown
}

/** A picked range of a take (the newest pick wins where picks overlap). */
export interface CompPick { takeId: string; start: number; end: number }

/** One automatic crossfade: its window in timeline samples (`end` exclusive), centred on the comp edge `at`. */
export interface AutoCrossfade { at: number; start: number; end: number; fromTake: string; toTake: string; curve: FadeCurve }

export class CompError extends Error {}

function fail(m: string): never {
  throw new CompError(m)
}

/**
 * Builds the regions of a comp from picks, applied in order: each pick paints over what is already there. A pick is
 * clipped to its take's range (an empty result is dropped). Adjacent regions of the same take are merged.
 */
export function compRegions(takes: readonly MusicTake[], picks: readonly CompPick[]): CompRegion[] {
  const byId = new Map(takes.map((t) => [t.id, t]))
  let regions: CompRegion[] = []
  for (const p of picks) {
    const t = byId.get(p.takeId)
    if (!t) fail(`no take ${p.takeId}`)
    const start = Math.max(p.start, t.start)
    const end = Math.min(p.end, t.start + t.length)
    if (end <= start) continue
    regions = paint(regions, { takeId: p.takeId, start, end })
  }
  return merge(regions)
}

function paint(regions: CompRegion[], n: CompRegion): CompRegion[] {
  const out: CompRegion[] = []
  for (const r of regions) {
    if (r.end <= n.start || r.start >= n.end) {
      out.push(r)
      continue
    }
    if (r.start < n.start) out.push({ ...r, end: n.start })
    if (r.end > n.end) out.push({ ...r, start: n.end })
  }
  out.push(n)
  return out.sort((a, b) => a.start - b.start)
}

function merge(regions: CompRegion[]): CompRegion[] {
  const out: CompRegion[] = []
  for (const r of regions) {
    const last = out[out.length - 1]
    if (last && last.takeId === r.takeId && last.end === r.start) last.end = r.end
    else out.push({ ...r })
  }
  return out
}

/**
 * Automatic crossfades. Every comp edge where the take changes (or where regions do not touch) gets a window of
 * `fadeLength` samples centred on the edge: it starts at `at - floor(fadeLength / 2)`. Returns [] for a zero length.
 */
export function autoCrossfades(regions: readonly CompRegion[], fadeLength: number, curve: FadeCurve): AutoCrossfade[] {
  if (!isSample(fadeLength) || fadeLength === 0) return []
  const before = Math.floor(fadeLength / 2)
  const out: AutoCrossfade[] = []
  for (let i = 1; i < regions.length; i++) {
    const a = regions[i - 1]
    const b = regions[i]
    if (a.takeId === b.takeId && a.end === b.start) continue
    const start = b.start - before
    out.push({ at: b.start, start, end: start + fadeLength, fromTake: a.takeId, toTake: b.takeId, curve })
  }
  return out
}

/**
 * Takes for the automatic take lane of one loop recording: one take per pass (`expectedTakes` in punch.ts). Each take
 * starts at its pass on the timeline and reads its own source from 0. Passes that would start before sample 0 cannot be
 * stored and are counted in `skipped`.
 */
export function takesFromPasses(laneId: string, ranges: readonly TakeRange[], sourceFor: (r: TakeRange) => string): { takes: NewTake[]; skipped: number } {
  const takes: NewTake[] = []
  let skipped = 0
  for (const r of ranges) {
    if (r.start < 0 || r.end <= r.start) {
      skipped++
      continue
    }
    takes.push({ id: `${laneId}-${r.cycle}`, sourceId: sourceFor(r), sourceStart: 0, start: r.start, length: r.end - r.start })
  }
  return { takes, skipped }
}

/** One row of the take-lane view: a lane's takes and the comp regions of its track (read-only, nothing is changed). */
export interface TakeLaneRow {
  laneId: string
  trackId: string
  takes: MusicTake[]
  /** Regions of the track's comp, in timeline order. */
  regions: CompRegion[]
}

/** Lanes (with their takes) and the comp regions of one track, for the take-lane UI. Missing takes are skipped. */
export function takeLaneRows(s: { takes?: readonly MusicTake[]; takeLanes?: readonly TakeLane[]; comps?: readonly Comp[] }, trackId: string): TakeLaneRow[] {
  const byId = new Map((s.takes ?? []).map((t) => [t.id, t]))
  const regions = (s.comps ?? []).find((c) => c.trackId === trackId)?.regions ?? []
  return (s.takeLanes ?? [])
    .filter((l) => l.trackId === trackId)
    .map((l) => ({ laneId: l.id, trackId, takes: l.takeIds.map((id) => byId.get(id)).filter((t): t is MusicTake => !!t), regions: regions.map((r) => ({ ...r })) }))
}

/**
 * Validates a pick and a fade before a `setComp` is written, returning the picks (existing regions first, the new pick
 * last so it wins) or throwing a CompError with the reason. Regions of the old comp are kept as picks, so a take change
 * never drops other regions. Negative-origin takes are fine: ranges are compared as given.
 */
export function picksWithNewPick(
  takes: readonly MusicTake[],
  old: Comp | undefined,
  pick: CompPick,
  fadeLength: number
): CompPick[] {
  const t = takes.find((x) => x.id === pick.takeId)
  if (!t) fail(`no take ${pick.takeId}`)
  if (!Number.isFinite(pick.start) || !Number.isFinite(pick.end) || !Number.isInteger(pick.start) || !Number.isInteger(pick.end)) fail('pick range must be whole samples')
  if (pick.end <= pick.start) fail('pick length must be positive')
  if (pick.end <= t.start || pick.start >= t.start + t.length) fail('pick lies outside the take')
  if (!Number.isInteger(fadeLength) || fadeLength < 0 || fadeLength > COMP_CAPS.fadeMax) fail('fade length out of range')
  return [...(old?.regions ?? []).map((r) => ({ takeId: r.takeId, start: r.start, end: r.end })), pick]
}

/**
 * Region picks (DAW-E10). The comp is the list of regions; a pick paints a take over a timeline range (`picksWithNewPick`),
 * an unpick removes the comp's coverage of a range (the track then plays its own clips there, silence if none). All are
 * pure: they return the picks for one `setComp` step (one undo) or throw a CompError.
 */
export function picksWithoutRange(old: Comp | undefined, start: number, end: number): CompPick[] {
  if (!Number.isInteger(start) || !Number.isInteger(end) || end <= start) fail('range must be whole samples with a positive length')
  const out: CompPick[] = []
  for (const r of old?.regions ?? []) {
    if (r.end <= start || r.start >= end) out.push({ takeId: r.takeId, start: r.start, end: r.end })
    else {
      if (r.start < start) out.push({ takeId: r.takeId, start: r.start, end: start })
      if (r.end > end) out.push({ takeId: r.takeId, start: end, end: r.end })
    }
  }
  return out
}

/** Which part of a take "Use" picks: the whole take, or only where it overlaps the loop or the punch range. */
export const PICK_RANGES = ['take', 'loop', 'punch'] as const
export type PickRange = (typeof PICK_RANGES)[number]

/**
 * The timeline range (samples, end exclusive) a pick of `take` covers for `mode`, or null when that range is not set or does
 * not overlap the take. Lets the user comp part of a take (for example one loop pass's chorus) without splitting it.
 */
export function pickRangeFor(
  take: Pick<MusicTake, 'start' | 'length'>,
  mode: PickRange,
  ranges: { loop?: { start: number; end: number } | null; punch?: { start: number; end: number } | null }
): { start: number; end: number } | null {
  const tEnd = take.start + take.length
  if (mode === 'take') return { start: take.start, end: tEnd }
  const r = ranges[mode]
  if (!r || !Number.isSafeInteger(r.start) || !Number.isSafeInteger(r.end) || r.end <= r.start) return null
  const start = Math.max(r.start, take.start), end = Math.min(r.end, tEnd)
  return end > start ? { start, end } : null
}

/** The region of a comp that covers a timeline position, or undefined. */
export function regionAt(comp: Comp | undefined, at: number): CompRegion | undefined {
  return (comp?.regions ?? []).find((r) => at >= r.start && at < r.end)
}

/**
 * The take to pick for a region when the user steps to the next (`dir` 1) or previous (-1) take of the lane, wrapping around.
 * Only takes whose range covers the whole region qualify; with none to move to the same take is returned.
 */
export function stepTake(takes: readonly MusicTake[], laneTakeIds: readonly string[], region: Pick<CompRegion, 'takeId' | 'start' | 'end'>, dir: 1 | -1): string {
  const byId = new Map(takes.map((t) => [t.id, t]))
  const usable = laneTakeIds.filter((id) => {
    const t = byId.get(id)
    return !!t && t.start <= region.start && t.start + t.length >= region.end
  })
  const i = usable.indexOf(region.takeId)
  if (usable.length === 0) return region.takeId
  if (i < 0) return usable[dir === 1 ? 0 : usable.length - 1]!
  return usable[(i + dir + usable.length) % usable.length]!
}

export interface NewTake { id: string; sourceId: string; sourceStart?: number; start: number; length: number }

/** Materialises a `NewTake` (defaults applied). */
export function toTake(n: NewTake): MusicTake {
  return { id: n.id, sourceId: n.sourceId, sourceStart: n.sourceStart ?? 0, start: n.start, length: n.length }
}

const list = (raw: unknown, what: string, cap: number): unknown[] => {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) fail(`${what} is not a list`)
  if ((raw as unknown[]).length > cap) fail(`more than ${cap} ${what}`)
  return raw as unknown[]
}

/**
 * Throws with the reason when the comping data of a music section is invalid. Call after the tracks and sources have
 * been validated: it checks references (take -> source, lane and comp -> track, lane -> take, region -> take range).
 */
export function validateComping(s: Record<string, unknown>): void {
  const trackIds = new Set(list(s.tracks, 'tracks', Infinity).map((t) => (isObj(t) ? (t as Record<string, unknown>).id : undefined)))
  const sourceIds = new Set(sourcesOf(s).map((x) => x.id))
  const takeRange = new Map<string, { start: number; end: number }>()
  for (const raw of list(s.takes, 'takes', COMP_CAPS.takes)) {
    if (!isObj(raw)) fail('a take is not an object')
    const t = raw as Record<string, unknown>
    if (!isMusicId(t.id) || takeRange.has(t.id)) fail('a take id is missing, invalid or duplicated')
    const where = `take ${t.id as string}`
    if (!isMusicId(t.sourceId) || !sourceIds.has(t.sourceId)) fail(`${where}: its audio source is not in the project`)
    if (!isSample(t.sourceStart)) fail(`${where}: source start out of range`)
    if (!isSample(t.start)) fail(`${where}: start out of range`)
    if (!isSample(t.length) || (t.length as number) < 1 || !isSample((t.start as number) + (t.length as number))) fail(`${where}: length out of range`)
    takeRange.set(t.id as string, { start: t.start as number, end: (t.start as number) + (t.length as number) })
  }
  const laneIds = new Set<string>()
  for (const raw of list(s.takeLanes, 'take lanes', COMP_CAPS.lanes)) {
    if (!isObj(raw)) fail('a take lane is not an object')
    const l = raw as Record<string, unknown>
    if (!isMusicId(l.id) || laneIds.has(l.id)) fail('a take lane id is missing, invalid or duplicated')
    laneIds.add(l.id)
    if (!isMusicId(l.trackId) || !trackIds.has(l.trackId)) fail(`take lane ${l.id as string}: its track is not in the project`)
    const seen = new Set<string>()
    for (const tid of list(l.takeIds, `take lane ${l.id as string} takes`, COMP_CAPS.takes)) {
      if (typeof tid !== 'string' || !takeRange.has(tid) || seen.has(tid)) fail(`take lane ${l.id as string}: take ${String(tid)} is missing or listed twice`)
      seen.add(tid)
    }
  }
  const compIds = new Set<string>()
  for (const raw of list(s.comps, 'comps', COMP_CAPS.comps)) {
    if (!isObj(raw)) fail('a comp is not an object')
    const c = raw as Record<string, unknown>
    if (!isMusicId(c.id) || compIds.has(c.id)) fail('a comp id is missing, invalid or duplicated')
    compIds.add(c.id)
    const where = `comp ${c.id as string}`
    if (!isMusicId(c.trackId) || !trackIds.has(c.trackId)) fail(`${where}: its track is not in the project`)
    if (!isSample(c.fadeLength) || (c.fadeLength as number) > COMP_CAPS.fadeMax) fail(`${where}: fade length out of range`)
    if (!(FADE_CURVES as readonly unknown[]).includes(c.fadeCurve)) fail(`${where}: fade curve is not supported`)
    let prevEnd = -1
    for (const rr of list(c.regions, `${where} regions`, COMP_CAPS.regions)) {
      if (!isObj(rr)) fail(`${where}: a region is not an object`)
      const r = rr as Record<string, unknown>
      const range = typeof r.takeId === 'string' ? takeRange.get(r.takeId) : undefined
      if (!range) fail(`${where}: a region names a take that is not in the project`)
      if (!isSample(r.start) || !isSample(r.end) || (r.end as number) <= (r.start as number)) fail(`${where}: region range is invalid`)
      if ((r.start as number) < prevEnd) fail(`${where}: regions overlap or are out of order`)
      if ((r.start as number) < range!.start || (r.end as number) > range!.end) fail(`${where}: a region lies outside its take`)
      prevEnd = r.end as number
    }
  }
}
