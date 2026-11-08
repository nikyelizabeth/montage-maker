// T30 step 1b: seek a muted video backwards to chosen frames; keep 8 of them on screen, labelled with wanted frame
// and reported mediaTime frame, so burned-in numbers can be compared by eye.
const src = 'file:///C:/Users/nickh/Projects/montage-maker-dev/planning/spikes/numbered-h264-gop12.mp4'
const FPS = 30
const wantedFrames = [250, 187, 100, 101, 61, 60, 13, 12]
const wrap = document.createElement('div')
wrap.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:99999;background:#222;display:flex;flex-wrap:wrap;gap:4px;color:#ff0;font:14px monospace'
document.body.appendChild(wrap)
const res = []
for (const f of wantedFrames) {
  const cell = document.createElement('div')
  cell.style.cssText = 'width:320px'
  const v = document.createElement('video')
  v.muted = true; v.preload = 'auto'; v.src = src; v.style.cssText = 'width:320px;height:180px;background:#000'
  const lab = document.createElement('div')
  cell.append(v, lab); wrap.appendChild(cell)
  await new Promise((r, j) => { v.onloadeddata = r; v.onerror = () => j(new Error('load')) })
  v.currentTime = Math.min(v.duration - 0.05, (f + 40) / FPS)
  await new Promise((r) => setTimeout(r, 300))
  const shown = await new Promise((r) => {
    v.requestVideoFrameCallback((_, md) => r(md.mediaTime))
    v.currentTime = f / FPS
    setTimeout(() => r(null), 1500)
  })
  const mf = shown === null ? null : shown * FPS
  lab.textContent = 'want ' + f + ' mediaTime*30=' + (mf === null ? 'null' : mf.toFixed(2))
  res.push({ want: f, mediaTimeFrame: mf })
}
await new Promise((r) => setTimeout(r, 500))
return res
