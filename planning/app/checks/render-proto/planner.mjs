// Render planner prototype (ARCH-render-graph-and-planner item 5). PROTOTYPE ONLY: pure, never imported by the app.
// Picks the cheapest strategy that gives the SAME file as a full render, from content keys the render graph already has
// (segment keys, scene keys) plus two proposed ones: `pictureKey` (everything that decides the encoded video stream)
// and `audioKey` (the pre-rendered mix). Every strategy returns a plain one-line reason for the Export window.
//
// Strategies (measured, planning/reports/render-proto-results.md):
//   copy     the finished file for this exact request is still valid             ~0 s
//   remux    only the mix or the container changed: copy the cached video stream  54 ms vs 3.8 s (bit-exact)
//   shared   several deliverables of the same picture: one compose, N encoders     -26 % wall, -24 % CPU (bit-exact)
//   full     anything else (today's path; segment and scene caches still apply)
// Not offered (measured, no win worth the cost): a lossless master (200 MB / 20 s at 1080p, 1.4x on re-encode only) and
// patching one panel into a master (1.16x, unsafe with cross-panel effects).

/** Peak memory of one shared compose with `n` encoders at `pixels` per frame (measured: 1 -> 1.1 GB, 4 -> 2.2 GB at 1080p). */
export function sharedMemMB(n, pixels) {
  const per1080 = 1110 + (n - 1) * 365
  return Math.round(per1080 * Math.max(0.25, pixels / (1920 * 1080)))
}

/**
 * @param {object} req
 * @param {{ pictureKey: string, audioKey: string, container: string, pixels: number }[]} req.deliverables
 * @param {Map<string, { pictureKey: string, audioKey: string, container: string, file: string }>} req.cache  finished
 *   video streams by pictureKey (valid only when the file still exists and its signature matches; the caller checks)
 * @param {{ freeMemMB: number, freeDiskBytes: number, protectedMedia: boolean }} req.machine
 * @param {{ fullSeconds: (d: object) => number, remuxSeconds?: number }} req.priors
 */
export function planRender(req) {
  const { deliverables, cache, machine, priors } = req
  const plans = []
  const toCompose = []
  for (const d of deliverables) {
    const hit = cache.get(d.pictureKey)
    if (hit && hit.audioKey === d.audioKey && hit.container === d.container) {
      plans.push({ d, strategy: 'copy', seconds: 0, reason: 'Nothing changed since the last export: the finished file is copied.' })
    } else if (hit && canRemux(hit.container, d.container)) {
      const what = hit.audioKey !== d.audioKey ? 'Only the sound changed' : 'Only the file type changed'
      plans.push({ d, strategy: 'remux', seconds: priors.remuxSeconds ?? 0.1, reason: `${what}: the picture is reused, nothing is re-encoded.` })
    } else {
      toCompose.push(d)
    }
  }
  // Same picture source, several outputs: compose once when the memory allows it, else one after another (today).
  const maxPixels = Math.max(0, ...toCompose.map((d) => d.pixels))
  const shareOk = toCompose.length > 1 && sharedMemMB(toCompose.length, maxPixels) <= machine.freeMemMB * 0.6
  for (const d of toCompose) {
    const full = priors.fullSeconds(d)
    plans.push(
      shareOk
        ? { d, strategy: 'shared', seconds: full * 0.74, reason: `${toCompose.length} versions are made from one pass over the panels.` }
        : { d, strategy: 'full', seconds: full, reason: toCompose.length > 1 ? 'Made one after another: not enough free memory to make them together.' : 'The picture changed, so the video is rendered.' }
    )
  }
  // Protected media: the cached stream lives in the job's private folder only, so copy/remux never use the shared cache.
  if (machine.protectedMedia) for (const p of plans) if (p.strategy === 'copy' || p.strategy === 'remux') p.private = true
  return { plans, seconds: plans.reduce((s, p) => s + p.seconds, 0) }
}

/** Stream copy works when the target container can hold the cached video codec (prototype: same family only). */
export function canRemux(from, to) {
  const fam = (c) => (c === 'mp4' || c === 'mov' || c === 'm4v' ? 'isom' : c)
  return fam(from) === fam(to)
}
