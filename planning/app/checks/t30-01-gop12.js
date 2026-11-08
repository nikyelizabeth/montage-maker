// T30 step 1: same reverse seek-per-frame measure as t29-12, on the short-GOP (12) proxy-style clip.
const src = 'file:///C:/Users/nickh/Projects/montage-maker-dev/planning/spikes/numbered-h264-gop12.mp4'
const FPS = 30
const run = async (rate, seconds) => {
  const v = document.createElement('video')
  v.muted = true; v.preload = 'auto'; v.src = src
  v.style.cssText = 'position:fixed;left:0;top:0;width:640px;height:360px;z-index:99999;background:#000'
  document.body.appendChild(v)
  await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error('load ' + (v.error && v.error.message))) })
  const dur = v.duration
  let want = dur - 0.05
  const errs = []
  const t0 = performance.now()
  let ticks = 0
  let last = -1
  v.currentTime = want; await new Promise((r) => setTimeout(r, 800))
  while (performance.now() - t0 < seconds * 1000 && want > 0.1) {
    const target = (Math.round(want * FPS) + 0.5) / FPS // half-frame offset: lands inside the wanted frame
    const wantedFrame = Math.round(want * FPS)
    if (target === last) { await new Promise((r) => setTimeout(r, 1000 / FPS)); want -= rate / FPS; continue }
    last = target
    const shown = await new Promise((res) => {
      let done = false
      const fin = (x) => { if (!done) { done = true; res(x) } }
      v.requestVideoFrameCallback((_, md) => fin(md.mediaTime))
      setTimeout(() => fin(null), 1500)
      v.currentTime = target
    })
    ticks++
    if (shown !== null) errs.push(Math.round(shown * FPS) - wantedFrame)
    want -= rate / FPS
  }
  const secs = (performance.now() - t0) / 1000
  v.remove()
  const abs = errs.map(Math.abs).sort((a, b) => a - b)
  const hist = {}
  for (const e of errs) hist[e] = (hist[e] || 0) + 1
  return { rate, dur, ticks, shownFrames: errs.length, seconds: +secs.toFixed(2), achievedFps: +(ticks / secs).toFixed(1), exact: errs.filter((e) => e === 0).length, medianErrFrames: abs[abs.length >> 1], maxErrFrames: abs[abs.length - 1], hist }
}
const out = []
for (const r of [0.25, 0.5, 1]) out.push(await run(r, 4))
return out
