import { AVATAR_MAX_BYTES, AVATAR_MAX_SIDE } from './profiles'

/** Side lengths and JPEG qualities tried, best first, until the encoded picture fits the avatar contract (24 KB, 128 px). */
export function avatarAttempts(): Array<{ side: number; quality: number }> {
  const out: Array<{ side: number; quality: number }> = []
  for (const side of [AVATAR_MAX_SIDE, 96, 64, 48]) for (const quality of [0.85, 0.7, 0.55, 0.4]) out.push({ side, quality })
  return out
}

/** Square crop of a w x h source: `zoom` >= 1 magnifies, `px`/`py` in [-1, 1] slide the window. Returns the source rectangle. */
export function squareCrop(w: number, h: number, zoom = 1, px = 0, py = 0): { sx: number; sy: number; size: number } {
  const z = Math.min(8, Math.max(1, Number.isFinite(zoom) ? zoom : 1))
  const size = Math.max(1, Math.min(w, h) / z)
  const clamp = (v: number): number => Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0))
  const sx = (w - size) / 2 + clamp(px) * ((w - size) / 2)
  const sy = (h - size) / 2 + clamp(py) * ((h - size) / 2)
  return { sx, sy, size }
}

/** First attempt whose encoded size fits the 24 KB contract, or null. `encode` returns the byte length for a given side/quality. */
export function firstFitting(encode: (side: number, quality: number) => number): { side: number; quality: number } | null {
  for (const a of avatarAttempts()) if (encode(a.side, a.quality) <= AVATAR_MAX_BYTES) return a
  return null
}
