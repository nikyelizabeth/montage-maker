/**
 * Player editing actions, pure rules (MP-2). The player (docked or detached) never edits anything itself: it asks the editor
 * window, which runs the action through the same operations as the rest of the app (one undo step each, originals untouched).
 * This module validates what crosses the window boundary and holds the small rules the player and the editor share.
 */
import { baseName, clamp, formatClock, playerKind, type PlayerKind } from './player'

export const PLAYER_ACTIONS = [
  'addToProject',
  'assignToPanel',
  'openInSplit',
  'sendRangeToTimeline',
  'captureFrame',
  'setThumbnail',
  'addToLibrary',
  'showInLibrary',
  'showInProjectMedia'
] as const
export type PlayerActionId = (typeof PLAYER_ACTIONS)[number]

export interface MarkRange {
  start: number
  end: number
}

export interface PlayerActionRequest {
  action: PlayerActionId
  /** The file the player shows (a path, or a protected Library reference). */
  path: string
  title: string
  kind: PlayerKind
  /** Marked In/Out, for `openInSplit`. */
  range?: MarkRange | null
  /** A still of the shown frame, for `captureFrame` and `setThumbnail` (made in the player, which owns the picture). */
  png?: Uint8Array
  /** Where the still was taken (seconds), for labels. */
  at?: number
}

export interface PlayerActionResult {
  ok: boolean
  message: string
}

/** The largest still accepted over IPC. */
export const MAX_STILL_BYTES = 40 * 1024 * 1024

const isId = (a: unknown): a is PlayerActionId => typeof a === 'string' && (PLAYER_ACTIONS as readonly string[]).includes(a)

/** A request that arrives over IPC, or null when anything is off. */
export function parsePlayerAction(raw: unknown): PlayerActionRequest | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (!isId(r.action)) return null
  if (typeof r.path !== 'string' || !r.path || r.path.length > 4096 || /^[a-z][a-z0-9+.-]+:\/\/(?!local\/)/i.test(r.path)) return null
  const kind = playerKind(r.path)
  if (!kind) return null
  const out: PlayerActionRequest = {
    action: r.action,
    path: r.path,
    title: typeof r.title === 'string' && r.title ? r.title.slice(0, 300) : baseName(r.path),
    kind
  }
  if (r.range != null) {
    const o = r.range as Partial<MarkRange>
    if (typeof o.start !== 'number' || typeof o.end !== 'number' || !Number.isFinite(o.start) || !Number.isFinite(o.end) || o.start < 0 || o.end <= o.start) return null
    out.range = { start: o.start, end: o.end }
  }
  if (r.png != null) {
    const png = r.png instanceof Uint8Array ? r.png : r.png instanceof ArrayBuffer ? new Uint8Array(r.png) : null
    if (!png || !png.length || png.length > MAX_STILL_BYTES) return null
    out.png = png
  }
  if (typeof r.at === 'number' && Number.isFinite(r.at) && r.at >= 0) out.at = r.at
  if ((r.action === 'captureFrame' || r.action === 'setThumbnail') && !out.png) return null
  if (r.action === 'openInSplit' && kind !== 'video' && kind !== 'audio') return null
  // A timed item needs its range; a still or GIF may come without one (it then takes the default length).
  if (r.action === 'sendRangeToTimeline' && (kind === 'video' || kind === 'audio') && !out.range) return null
  return out
}

/** The clip trim for a marked range: whole frames of the clip's source fps, kept inside the media. null when nothing is left. */
export function rangeToClipTrim(range: MarkRange, fps: number, duration?: number | null): { in: number; duration: number } | null {
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(range.start) || !Number.isFinite(range.end)) return null
  const max = duration && Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const from = Math.round(clamp(range.start, 0, max) * fps)
  const to = Math.round(clamp(range.end, 0, max) * fps)
  const last = Number.isFinite(max) ? Math.floor(max * fps + 1e-6) : Infinity
  const a = Math.min(from, last)
  const b = Math.min(to, last)
  if (b <= a) return null
  return { in: a / fps, duration: (b - a) / fps }
}

/** Marks as the user sets them: In and Out in any order, kept inside the media. null until both are set and apart. */
export function markRange(a: number | null, b: number | null, duration: number): MarkRange | null {
  if (a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b)) return null
  const max = Number.isFinite(duration) && duration > 0 ? duration : Infinity
  const lo = clamp(Math.min(a, b), 0, max)
  const hi = clamp(Math.max(a, b), 0, max)
  return hi - lo >= 0.01 ? { start: lo, end: hi } : null
}

/** "0:12 – 0:31 (19 s)" */
export function rangeText(r: MarkRange): string {
  const len = r.end - r.start
  return `${formatClock(r.start)} – ${formatClock(r.end)} (${len >= 10 ? Math.round(len) : Math.round(len * 10) / 10} s)`
}

/** What each action needs from the shown item, for the player's menu: a reason (a tooltip) when it can't be used. */
export function actionRefusal(action: PlayerActionId, kind: PlayerKind, isProtected: boolean): string | null {
  switch (action) {
    case 'openInSplit':
      return kind === 'video' || kind === 'audio' ? null : 'Split / Trim works on videos and sound files.'
    case 'sendRangeToTimeline':
      return null
    case 'setThumbnail':
      return kind === 'audio' ? 'A sound file has no picture to use.' : null
    case 'captureFrame':
      return kind === 'audio' ? 'A sound file has no picture to capture.' : null
    case 'addToLibrary':
      return isProtected ? 'This item is already in the Library (a protected folder).' : null
    default:
      return null
  }
}

/** Title for a held frame, e.g. "Frame of Beach.mp4 at 0:12". Never used for protected items (see the editor). */
export const frameLabel = (title: string, at: number | undefined, kind: PlayerKind): string =>
  kind === 'video' && at !== undefined ? `Frame of ${title} at ${formatClock(at)}` : `Picture ${title}`
