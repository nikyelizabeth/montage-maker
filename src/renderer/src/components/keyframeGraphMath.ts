/** Pure helpers for the SF-2 value/speed graph (testable without React). */

/** Snap a raw time delta so moving keys land on playhead / ends / other keys (px threshold). */
export function snapTimeDelta(
  raw: number,
  movingT: number[],
  targets: number[],
  pps: number,
  snapPx: number,
  lo: number,
  hi: number
): number {
  let best = raw
  let bestD = snapPx / Math.max(pps, 1e-6)
  for (const t0 of movingT) {
    for (const tgt of targets) {
      const d = tgt - (t0 + raw)
      if (Math.abs(d) < bestD) {
        bestD = Math.abs(d)
        best = raw + d
      }
    }
  }
  return Math.min(hi, Math.max(lo, best))
}
