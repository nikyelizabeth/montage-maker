/** Frame timing of an animated WebP, turned into a constant rate FFmpeg can read from raw frames. */

/** Browsers show frames with a zero (or tiny) delay at 100 ms. */
export const WEBP_DEFAULT_DELAY_MS = 100
const MAX_FPS = 100

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

export interface WebpTiming {
  /** Delay per frame in ms after the tiny/missing ones are fixed. */
  delays: number[]
  /** Constant output rate. */
  fps: number
  /** How many output frames each source frame is held for. */
  repeats: number[]
  /** Seconds. */
  duration: number
}

export function webpTiming(delay: number[] | undefined, frames: number): WebpTiming {
  const delays = Array.from({ length: frames }, (_, i) => {
    const d = Number(delay?.[i])
    return Number.isFinite(d) && d > 10 ? Math.round(d) : WEBP_DEFAULT_DELAY_MS
  })
  let step = delays.reduce(gcd, 0)
  // Never faster than MAX_FPS: a finer step is rounded to whole 10 ms.
  if (1000 / step > MAX_FPS) step = 1000 / MAX_FPS
  const repeats = delays.map((d) => Math.max(1, Math.round(d / step)))
  const total = repeats.reduce((a, b) => a + b, 0)
  const fps = 1000 / step
  return { delays, fps: Math.round(fps * 1000) / 1000, repeats, duration: total / fps }
}
