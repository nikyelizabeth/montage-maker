/**
 * Preview quality (display only, never part of the project or the export): Full, Half, Quarter, or
 * Auto, which starts at Full and drops one step whenever playback is dropping frames.
 */
export type QualityScale = 1 | 0.5 | 0.25
export type QualityChoice = 'full' | 'half' | 'quarter' | 'auto'

export const QUALITY_CHOICES: { value: QualityChoice; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'half', label: 'Half' },
  { value: 'quarter', label: 'Quarter' },
  { value: 'auto', label: 'Auto' }
]

const FIXED: Record<Exclude<QualityChoice, 'auto'>, QualityScale> = { full: 1, half: 0.5, quarter: 0.25 }

/** The scale of a fixed choice; Auto starts at Full. */
export const choiceScale = (c: QualityChoice): QualityScale => (c === 'auto' ? 1 : FIXED[c])

export const isChoice = (v: unknown): v is QualityChoice => v === 'full' || v === 'half' || v === 'quarter' || v === 'auto'

/** Remembered choice of one window (`key` names the window kind); unknown or unreadable values give `fallback`. */
export function loadChoice(key: string, fallback: QualityChoice, store: Pick<Storage, 'getItem'> | null = safeStorage()): QualityChoice {
  try {
    const v = store?.getItem(key)
    return isChoice(v) ? v : fallback
  } catch {
    return fallback
  }
}

export function saveChoice(key: string, c: QualityChoice, store: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    store?.setItem(key, c)
  } catch {
    /* a per-window convenience only */
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/** A frame later than this after the last one counts as dropped (60 Hz display: one missed refresh is ~33 ms). */
export const LATE_MS = 25
/** Frames judged together, and the share of late ones that makes the picture too heavy. */
export const WINDOW_FRAMES = 30
export const LATE_SHARE = 0.25

export interface AutoState {
  scale: QualityScale
  frames: number
  late: number
}

export const autoStart = (): AutoState => ({ scale: 1, frames: 0, late: 0 })

const STEP_DOWN: Record<QualityScale, QualityScale> = { 1: 0.5, 0.5: 0.25, 0.25: 0.25 }

/**
 * Adds one drawn frame (`dtMs` since the previous one, while playing). After a full window it either
 * drops one step (too many late frames) or starts a fresh window. Pure.
 */
export function autoFrame(s: AutoState, dtMs: number): AutoState {
  const frames = s.frames + 1
  const late = s.late + (dtMs > LATE_MS ? 1 : 0)
  if (frames < WINDOW_FRAMES) return { ...s, frames, late }
  if (late / frames > LATE_SHARE) return { scale: STEP_DOWN[s.scale], frames: 0, late: 0 }
  return { ...s, frames: 0, late: 0 }
}
