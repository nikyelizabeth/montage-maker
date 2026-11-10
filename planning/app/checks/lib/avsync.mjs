// Pure A/V-sync measuring helpers for the Music Video reference production (combined-e2e-journey.mjs).
// They only parse ffmpeg stderr text, so they are unit-tested on canned output (test/combinedJourney.test.ts).

/** Luma (signalstats YAVG) above which a frame counts as a flash. */
export const FLASH_LUMA = 128
/** Bright frames closer than this (s) belong to one flash (a transition can smear a flash over two frames). */
export const FLASH_GROUP_SECONDS = 0.2

/** Stream fps from ffmpeg's input banner ("..., 30 fps, ..."), NaN when absent. */
export function parseFps(stderr) {
  return Number(/, ([\d.]+) fps/.exec(String(stderr))?.[1] ?? NaN)
}

/**
 * Flash times (s) from `-vf signalstats,metadata=print:key=lavfi.signalstats.YAVG` stderr: frames whose mean luma is above
 * FLASH_LUMA, grouped so only the first frame of each flash is kept. Returns { fps, times }.
 */
export function parseFlashTimes(stderr, luma = FLASH_LUMA) {
  const text = String(stderr)
  const out = []
  let pts = null
  for (const line of text.split(/\r?\n/)) {
    const p = /pts_time:([\d.]+)/.exec(line)
    if (p) pts = Number(p[1])
    const y = /lavfi\.signalstats\.YAVG=([\d.]+)/.exec(line)
    if (y && pts !== null && Number(y[1]) > luma) out.push(pts)
  }
  return { fps: parseFps(text), times: out.filter((x, i) => i === 0 || x - out[i - 1] > FLASH_GROUP_SECONDS) }
}

/** Sound onset times (s) after silence: the `silence_end:` values of `-af silencedetect` stderr. */
export function parseClickTimes(stderr) {
  return [...String(stderr).matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]))
}

/** One frame in ms for an fps (falls back to 30 fps when the fps is unknown). */
export function frameMs(fps) {
  return Number.isFinite(fps) && fps > 0 ? 1000 / fps : 1000 / 30
}

/** Pair the first `count` flashes with the clicks in order; offsetMs = click - flash, rounded to 0.1 ms (null when no click). */
export function pairFlashesClicks(flashes, clicks, count = 2) {
  return flashes.slice(0, count).map((t, i) => ({ flash: t, click: clicks[i] ?? null, offsetMs: clicks[i] === undefined ? null : Math.round((clicks[i] - t) * 10000) / 10 }))
}

/** True when there are `count` pairs and every click lies within one frame of its flash. */
export function inSync(pairs, fps, count = 2) {
  const tol = frameMs(fps)
  return pairs.length === count && pairs.every((x) => x.offsetMs !== null && Math.abs(x.offsetMs) <= tol)
}
