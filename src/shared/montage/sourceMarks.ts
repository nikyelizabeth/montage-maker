/**
 * Source-monitor In/Out marks on a library item (1.6.18 CE-monitors). Pure and additive: the project
 * stores an optional `marks` object per media item; old projects simply have none.
 * Keys: I sets In, O sets Out, X clears both, Alt+I / Alt+O clear one.
 */
export interface SourceMarks {
  in?: number
  out?: number
}

/** Shortest range worth keeping (one frame at 100 fps); In and Out never meet or cross. */
const MIN_RANGE = 0.01

const snap = (t: number, fps: number): number => {
  const f = Number.isFinite(fps) && fps > 0 ? fps : 30
  return Math.round(t * f) / f
}

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : undefined)

/** Result with no keys when nothing is set, so the item stays clean (undefined = remove `marks`). */
const pack = (i: number | undefined, o: number | undefined): SourceMarks | undefined =>
  i === undefined && o === undefined ? undefined : { ...(i !== undefined ? { in: i } : {}), ...(o !== undefined ? { out: o } : {}) }

/**
 * Reads stored marks from an untrusted project value: ignores anything not a finite non-negative
 * number, clamps to the clip length (when known), and drops an Out that is not after the In.
 */
export function readMarks(raw: unknown, duration: number | null): SourceMarks | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const max = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  let i = num(r.in)
  let o = num(r.out)
  if (i !== undefined) i = Math.min(i, max)
  if (o !== undefined) o = Math.min(o, max)
  if (i !== undefined && o !== undefined && o - i < MIN_RANGE) {
    // A crossed pair is kept as the In alone: data is kept, never invented.
    o = undefined
  }
  return pack(i, o)
}

/** Sets In at `t` (snapped to a frame, clamped to the clip). An Out at or before it is cleared. */
export function setIn(marks: SourceMarks | undefined, t: number, fps: number, duration: number | null): SourceMarks | undefined {
  const max = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const i = Math.min(Math.max(0, snap(t, fps)), max)
  const o = marks?.out
  return pack(i, o !== undefined && o - i >= MIN_RANGE ? o : undefined)
}

/** Sets Out at `t`. An In at or after it is cleared. */
export function setOut(marks: SourceMarks | undefined, t: number, fps: number, duration: number | null): SourceMarks | undefined {
  const max = duration !== null && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const o = Math.min(Math.max(0, snap(t, fps)), max)
  const i = marks?.in
  return pack(i !== undefined && o - i >= MIN_RANGE ? i : undefined, o)
}

/** X: clears both marks. */
export const clearMarks = (): undefined => undefined
/** Alt+I. */
export const clearIn = (marks: SourceMarks | undefined): SourceMarks | undefined => pack(undefined, marks?.out)
/** Alt+O. */
export const clearOut = (marks: SourceMarks | undefined): SourceMarks | undefined => pack(marks?.in, undefined)

/** The range to play or use: In (or 0) to Out (or the end). Null when the clip length is unknown and there is no Out. */
export function markedRange(marks: SourceMarks | undefined, duration: number | null): { start: number; end: number } | null {
  const known = duration !== null && Number.isFinite(duration) && duration > 0
  const start = marks?.in ?? 0
  const end = marks?.out ?? (known ? duration : undefined)
  if (end === undefined || end - start < MIN_RANGE) return null
  return { start, end }
}

/** Returns `item` with `marks` set or removed, leaving the other fields untouched. */
export function withMarks<T extends { marks?: SourceMarks }>(item: T, marks: SourceMarks | undefined): T {
  const { marks: _old, ...rest } = item
  void _old
  return (marks ? { ...rest, marks } : rest) as T
}
