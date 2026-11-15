// Clip speed, reverse and freeze frame (K4): how a clip's output frames map to source time, and what the
// sound does. Pure, shared by the op layer, the Preview and the export so they agree.

export const SPEED_MIN = 0.25
export const SPEED_MAX = 4
export const SPEED_PRESETS: readonly number[] = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4]
/** Longest stretch of source (seconds) a reversed clip may use: the export holds those frames in memory (scaled to at most twice the panel). */
export const MAX_REVERSE_SOURCE = 20

/** The properties a clip carries for time remapping (all optional; unset is normal playback). */
export interface Remap {
  /** 0.25..4; unset: 1. */
  speed?: number
  /** Plays the used stretch of the source backwards. */
  reverse?: boolean
  /** Shows the single source frame at the clip's `in` for the whole clip. */
  freeze?: boolean
  /** The clip's own sound is left out. */
  muteAudio?: boolean
  /** Disabled clips stay on the timeline but contribute neither picture nor sound. */
  disabled?: boolean
}

export const clampSpeed = (v: number): number => (Number.isFinite(v) ? Math.min(SPEED_MAX, Math.max(SPEED_MIN, Math.round(v * 1000) / 1000)) : 1)

/** The effective speed (1 for a freeze and when unset). */
export const clipSpeed = (c: Remap): number => (c.freeze ? 1 : c.speed && c.speed > 0 ? clampSpeed(c.speed) : 1)

/** Whether the clip's picture needs more than plain playback. */
export const isRemapped = (c: Remap): boolean => !!c.freeze || !!c.reverse || clipSpeed(c) !== 1

/**
 * Whether the clip's own sound is heard. Reversed, frozen and disabled clips are silent (stated in the inspector):
 * a reversed or still soundtrack is not offered, the pitch-kept stretch only applies to forward playback.
 */
export const clipAudible = (c: Remap): boolean => !c.reverse && !c.freeze && !c.muteAudio && !c.disabled

/** Whether the clip paints its source picture (disabled clips are black fillers; sourceId stays on the stored clip). */
export const clipShowsPicture = (c: { disabled?: boolean }): boolean => !c.disabled

/**
 * Seconds of source the clip uses (the clip plays `play` seconds of output): `play × speed`, cut at the end of a
 * reversed clip's source (a reversed clip does not loop).
 */
export function sourceSpan(c: Remap & { in?: number }, playSeconds: number, natural: number | null): number {
  if (c.freeze) return 0
  const w = playSeconds * clipSpeed(c)
  if (!c.reverse) return w
  const room = natural && natural > 0 ? Math.max(0, natural - (c.in ?? 0)) : Infinity
  return Math.min(w, room, MAX_REVERSE_SOURCE)
}

/**
 * Source time to show for the clip's output frame `k` (0-based within the clip, k < play frames). Matches the
 * export (`setpts=PTS/speed` then `fps`, or `reverse`): the source frame nearest to `k × speed` frames in.
 */
export function remapTime(c: Remap & { in?: number }, k: number, playFrames: number, fps: number, natural: number | null): number {
  const inPoint = c.in ?? 0
  const s = clipSpeed(c)
  let t: number
  if (c.freeze) t = inPoint + 0.5 / fps
  else if (c.reverse) {
    const w = sourceSpan(c, playFrames / fps, natural)
    t = Math.max(inPoint, inPoint + w - (k * s + 0.5) / fps)
  } else {
    t = inPoint + (k * s + 0.5) / fps
    if (natural && natural > 0) t %= natural
  }
  return Math.max(0, t - 0.0005)
}

/** `atempo` filters for a speed (each takes 0.5..100, so slower than 0.5 chains); '' at 1. */
export function atempoChain(rate: number): string[] {
  if (Math.abs(rate - 1) < 1e-6) return []
  const out: string[] = []
  let r = rate
  while (r < 0.5) {
    out.push('atempo=0.5')
    r /= 0.5
  }
  out.push(`atempo=${r.toFixed(6)}`)
  return out
}

/** Short badge for the timeline ("2×", "0.5×", "◀", "❄"), or '' for normal playback. */
export function speedBadge(c: Remap): string {
  if (c.freeze) return 'Freeze'
  const s = clipSpeed(c)
  const parts: string[] = []
  if (c.reverse) parts.push('Rev')
  if (s !== 1) parts.push(`${+s.toFixed(3)}×`)
  return parts.join(' ')
}
