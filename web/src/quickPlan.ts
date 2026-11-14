// Pure Quick-flow timing: which clip is on screen at output frame i. Browser-safe, unit-tested in Node.
export interface QuickClip {
  id: string
  name: string
  seconds: number
}

export const MIN_CLIP_SECONDS = 0.5
export const MAX_CLIP_SECONDS = 30

export function clampSeconds(s: number): number {
  if (!Number.isFinite(s)) return 2
  return Math.min(MAX_CLIP_SECONDS, Math.max(MIN_CLIP_SECONDS, s))
}

/** Frame count per clip (rounded, at least 1) and the total. */
export function planFrames(clips: QuickClip[], fps: number): { perClip: number[]; total: number } {
  const perClip = clips.map((c) => Math.max(1, Math.round(clampSeconds(c.seconds) * fps)))
  return { perClip, total: perClip.reduce((a, b) => a + b, 0) }
}

/** Index of the clip shown at output frame `frame`, or -1 past the end. */
export function clipAtFrame(perClip: number[], frame: number): number {
  let acc = 0
  for (let i = 0; i < perClip.length; i++) {
    acc += perClip[i]
    if (frame < acc) return i
  }
  return -1
}
