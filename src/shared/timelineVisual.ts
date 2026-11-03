/**
 * Visual timeline (spec 30): which clips get a thumbnail or a filmstrip, how many pictures are
 * drawn per frame, and in what order missing thumbnails are requested. Pure and cheap: the cost of
 * a frame depends on what is in view, never on the number of clips in the project.
 */

/** Row heights (CSS px) of the thumbnail sizes; the normal timeline uses 12..24. */
export const VISUAL_SIZES = { small: 36, medium: 52, large: 76 } as const
export type VisualSize = keyof typeof VISUAL_SIZES

/** Pictures drawn per frame at most; past this clips keep their flat colour. */
export const MAX_TILES_PER_FRAME = 600
/** Thumbnails fetched at once (each is one IPC call and at most one cached JPEG; never a preview copy). */
export const MAX_THUMB_LOADS = 4
/** Thumbnails asked for from the main process per frame at most. */
export const MAX_THUMB_WANTS = 64

export type Lod = 'none' | 'single' | 'strip'

/**
 * Backing-store size of the timeline canvas for a CSS size and a device pixel ratio. The one place
 * that decides it, so a resize, a monitor change or a Windows scaling change all agree. Bad input
 * (0, NaN, negative) gives an empty canvas size, never a throw.
 */
export function canvasSize(cssW: number, cssH: number, dpr: number): { width: number; height: number; cssW: number; cssH: number } {
  const ok = (n: number): number => (Number.isFinite(n) && n > 0 ? n : 0)
  const r = Number.isFinite(dpr) && dpr > 0 ? dpr : 1
  const w = ok(cssW)
  const h = ok(cssH)
  return { width: w && h ? Math.max(1, Math.round(w * r)) : 0, height: w && h ? Math.max(1, Math.round(h * r)) : 0, cssW: w, cssH: h }
}

/** A tile is 16:9 and fills the row height (less a 2 px margin). */
export const tileWidth = (rowH: number): number => Math.max(8, Math.round(((rowH - 2) * 16) / 9))

/**
 * Level of detail of one clip from its drawn width: too small for a readable picture -> none (the
 * flat colour stands for the aggregate); room for about one tile -> a single picture; room for
 * several -> a filmstrip of repeated samples. Rows too short for a picture show none.
 */
export function lodFor(clipW: number, rowH: number): Lod {
  if (rowH < 28) return 'none'
  const tw = tileWidth(rowH)
  if (clipW < tw * 0.6) return 'none'
  if (clipW < tw * 2) return 'single'
  return 'strip'
}

export interface Span {
  x0: number
  x1: number
}

export interface TileOp {
  /** Index in the row. */
  index: number
  /** Left edge of each tile (CSS px, already clipped to the view). */
  xs: number[]
  tw: number
  lod: Lod
}

/** First index whose x1 is greater than `t` (rows are sorted by start and do not overlap). */
function firstEnding(row: readonly Span[], t: number): number {
  let lo = 0
  let hi = row.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (row[mid].x1 <= t) lo = mid + 1
    else hi = mid
  }
  return lo
}

/**
 * The pictures to draw in one row: only clips overlapping [viewT0, viewT1] (montage seconds), each
 * with the tile positions inside the view. `budget.left` is shared between rows and counts down.
 */
export function planRow(row: readonly Span[], viewT0: number, viewT1: number, pps: number, rowH: number, budget: { left: number }): TileOp[] {
  const out: TileOp[] = []
  if (rowH < 28) return out
  const tw = tileWidth(rowH)
  const step = tw + 2
  for (let i = firstEnding(row, viewT0); i < row.length && row[i].x0 < viewT1; i++) {
    if (budget.left <= 0) break
    const b = row[i]
    const w = (b.x1 - b.x0) * pps
    const lod = lodFor(w, rowH)
    if (lod === 'none') continue
    const left = b.x0 * pps
    const right = b.x1 * pps
    const xs: number[] = []
    if (lod === 'single') xs.push(left)
    else {
      // Align tiles to the clip start but skip those outside the view.
      const a = Math.max(left, viewT0 * pps - step)
      const first = left + Math.floor((a - left) / step) * step
      for (let x = first; x < right - 2 && x < viewT1 * pps && xs.length < budget.left; x += step) xs.push(x)
    }
    if (xs.length) {
      out.push({ index: i, xs, tw, lod })
      budget.left -= xs.length
    }
  }
  return out
}

/**
 * Which thumbnails to fetch: the ones the last frame wanted, newest request first, a few at a time.
 * Drawing only calls `want`; nothing is ever queued for a clip that is no longer in view.
 */
export class ThumbQueue {
  private wanted = new Set<string>()
  private loading = new Set<string>()
  private readonly maxLoads: number
  private readonly maxWants: number
  constructor(maxLoads: number = MAX_THUMB_LOADS, maxWants: number = MAX_THUMB_WANTS) {
    this.maxLoads = maxLoads
    this.maxWants = maxWants
  }
  /** Start of a frame: forget what the previous frame wanted. */
  beginFrame(): void {
    this.wanted.clear()
  }
  want(key: string): void {
    if (this.wanted.size < this.maxWants) this.wanted.add(key)
  }
  /** Keys to start loading now (marks them as loading). */
  take(): string[] {
    const out: string[] = []
    for (const k of this.wanted) {
      if (this.loading.size >= this.maxLoads) break
      if (this.loading.has(k)) continue
      this.loading.add(k)
      out.push(k)
    }
    return out
  }
  done(key: string): void {
    this.loading.delete(key)
  }
  get active(): number {
    return this.loading.size
  }
}

/** Frames in a time-based filmstrip image, and the size of each. */
export const STRIP_FRAMES = 12
export const STRIP_TILE_W = 128
export const STRIP_TILE_H = 72

/** Where the filmstrip samples an item: the middle of each of STRIP_FRAMES equal parts of its length. */
export function stripTimes(duration: number, frames: number = STRIP_FRAMES): number[] {
  const d = Math.max(0, duration)
  return Array.from({ length: frames }, (_, k) => (d * (k + 0.5)) / frames)
}

/**
 * Which filmstrip frame shows what a tile starting at `tileLeft` (px) of a clip placed at `clipLeft` (px)
 * plays: the source time is the clip's `in` point plus the distance along the clip (a shorter source
 * loops), taken at the middle of the tile. `natural` is the item's length in seconds.
 */
export function stripFrame(tileLeft: number, tileWidth: number, clipLeft: number, pps: number, inPoint: number, natural: number, frames: number = STRIP_FRAMES): number {
  if (!(natural > 0) || !(pps > 0)) return 0
  let t = inPoint + (tileLeft + tileWidth / 2 - clipLeft) / pps
  t = ((t % natural) + natural) % natural
  return Math.min(frames - 1, Math.max(0, Math.floor((t / natural) * frames)))
}
