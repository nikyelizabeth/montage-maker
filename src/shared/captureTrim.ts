/**
 * Capture quick trim (CAP-trim-parity-budget / G9-CAP-1). Pure and Electron-free.
 *
 * Quick trim makes a NEW Library capture from an existing stopped recording without opening the timeline editor.
 * The source capture is never rewritten. The person picks an in/out window (seconds of recorded time); applying
 * copies the overlapping encoder segments into a new capture through the shared encrypted writer (main). Undo
 * discards only the new capture id. Preview reports the clamped window before commit.
 *
 * Codex decision: CE-trim (`shared/montage/trim.ts`) mutates arrangement clips; it is the wrong domain here.
 * Capture quick-trim shares the save-last "new asset, source untouched" pattern instead of ripple/roll ops.
 */

/** Minimum kept duration after trim (one second of recorded time). */
export const CAPTURE_TRIM_MIN_SEC = 1

export interface CaptureTrimRequest {
  /** Existing stopped capture id. */
  sourceId: string
  /** Recorded duration of the source (seconds). */
  sourceDurationSec: number
  inSec: number
  outSec: number
  /** When true the new asset must go through the encrypted writer; never a plaintext sidecar. */
  protected: boolean
  sourceLabel: string
}

/** Clamped recipe ready to preview or apply. */
export interface CaptureTrimRecipe {
  sourceId: string
  inSec: number
  outSec: number
  durationSec: number
  protected: boolean
  label: string
}

export type CaptureTrimValidate =
  | { ok: true; recipe: CaptureTrimRecipe }
  | { ok: false; notice: string }

export interface CaptureTrimPreview {
  inSec: number
  outSec: number
  durationSec: number
  label: string
  /** Plain notice when the request was clamped (never a silent change). */
  notice: string | null
}

/** Undo entry for one successful apply (main stores the new capture id). */
export interface CaptureTrimUndoEntry {
  kind: 'apply'
  newId: string
  sourceId: string
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000
}

/** Clamps in/out into the source duration; swaps when reversed. Never invents a duration. */
export function clampTrimWindow(inSec: number, outSec: number, sourceDurationSec: number): { inSec: number; outSec: number; clamped: boolean } {
  const dur = Number.isFinite(sourceDurationSec) && sourceDurationSec > 0 ? sourceDurationSec : 0
  let a = Number.isFinite(inSec) ? inSec : 0
  let b = Number.isFinite(outSec) ? outSec : dur
  let clamped = a !== inSec || b !== outSec
  if (a > b) {
    const t = a
    a = b
    b = t
    clamped = true
  }
  const inClamped = Math.min(Math.max(0, a), dur)
  const outClamped = Math.min(Math.max(0, b), dur)
  if (inClamped !== a || outClamped !== b) clamped = true
  return { inSec: round3(inClamped), outSec: round3(outClamped), clamped }
}

/**
 * Validates a quick-trim request. Refuses empty / sub-minimum windows and incomplete sources.
 * A protected request stays marked protected so main never writes a plaintext derived file.
 */
export function validateQuickTrim(req: CaptureTrimRequest): CaptureTrimValidate {
  if (!req.sourceId || !/^[0-9a-f]{32}$/.test(req.sourceId)) return { ok: false, notice: 'Choose a capture to trim.' }
  if (!(req.sourceDurationSec > 0) || !Number.isFinite(req.sourceDurationSec)) {
    return { ok: false, notice: 'This capture has no recorded duration to trim.' }
  }
  const { inSec, outSec, clamped } = clampTrimWindow(req.inSec, req.outSec, req.sourceDurationSec)
  const durationSec = round3(outSec - inSec)
  if (durationSec < CAPTURE_TRIM_MIN_SEC) {
    return { ok: false, notice: `Keep at least ${CAPTURE_TRIM_MIN_SEC} second of the capture.` }
  }
  const base = (req.sourceLabel || 'Capture').trim() || 'Capture'
  const label = `${base} (trimmed)`
  const recipe: CaptureTrimRecipe = {
    sourceId: req.sourceId,
    inSec,
    outSec,
    durationSec,
    protected: !!req.protected,
    label
  }
  if (clamped) {
    // Still ok: preview will surface the clamp notice.
    return { ok: true, recipe }
  }
  return { ok: true, recipe }
}

/** Preview before commit: clamped window + honest clamp notice. Does not write anything. */
export function previewQuickTrim(req: CaptureTrimRequest): CaptureTrimPreview | { ok: false; notice: string } {
  const v = validateQuickTrim(req)
  if (!v.ok) return v
  const raw = clampTrimWindow(req.inSec, req.outSec, req.sourceDurationSec)
  return {
    inSec: v.recipe.inSec,
    outSec: v.recipe.outSec,
    durationSec: v.recipe.durationSec,
    label: v.recipe.label,
    notice: raw.clamped ? 'The trim was limited to the length of the capture.' : null
  }
}

/**
 * Maps a time window onto segment indices (oldest-first). Encoder chunks are not frame-timed in path B;
 * segments are assumed to span the source duration evenly for selection. Always keeps at least one segment
 * when the source has any. Empty source → empty selection (apply refuses).
 */
export function segmentRangeForTrim(
  segmentCount: number,
  sourceDurationSec: number,
  inSec: number,
  outSec: number
): { from: number; to: number } | null {
  if (!(segmentCount >= 1) || !(sourceDurationSec > 0)) return null
  const { inSec: a, outSec: b } = clampTrimWindow(inSec, outSec, sourceDurationSec)
  if (b - a < CAPTURE_TRIM_MIN_SEC) return null
  const from = Math.min(segmentCount - 1, Math.max(0, Math.floor((a / sourceDurationSec) * segmentCount)))
  let to = Math.min(segmentCount - 1, Math.max(0, Math.ceil((b / sourceDurationSec) * segmentCount) - 1))
  if (to < from) to = from
  return { from, to }
}

export function pushTrimUndo(stack: readonly CaptureTrimUndoEntry[], entry: CaptureTrimUndoEntry): CaptureTrimUndoEntry[] {
  return [...stack, entry]
}

export function popTrimUndo(stack: readonly CaptureTrimUndoEntry[]): { stack: CaptureTrimUndoEntry[]; entry: CaptureTrimUndoEntry | null } {
  if (!stack.length) return { stack: [], entry: null }
  const next = stack.slice(0, -1)
  return { stack: next, entry: stack[stack.length - 1]! }
}
