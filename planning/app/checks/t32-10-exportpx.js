const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const url = 'file:///C:/Users/nickh/AppData/Local/Temp/mm-c/t32/out/t32-half.mp4'
const v = document.createElement('video')
v.muted = true; v.preload = 'auto'; v.src = url
const ok = await new Promise((res) => { v.onloadeddata = () => res(true); v.onerror = () => res(String(v.error?.message ?? 'error')); setTimeout(() => res('timeout'), 8000) })
if (ok !== true) return { loaded: ok }
const bg = [32, 64, 192]
const out = { loaded: true, size: [v.videoWidth, v.videoHeight], dur: v.duration }
for (const t of [0.5, 1.0]) {
  v.currentTime = t
  await new Promise((r) => { v.onseeked = r; setTimeout(r, 4000) })
  await wait(200)
  const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0)
  const avg = (x, y) => { const d = g.getImageData(x - 1, y - 1, 2, 2).data; return [0, 1, 2].map((k) => Math.round((d[k] + d[4 + k] + d[8 + k] + d[12 + k]) / 4)) }
  const p1 = avg(320, 180), p2 = avg(960, 180)
  const expect = p2.map((x, i) => Math.round((x + bg[i]) / 2))
  out[t] = { p1, p2, expect, maxDiff: Math.max(...p1.map((x, i) => Math.abs(x - expect[i]))) }
}
out.previewCanvas = [77, 108, 142]
return out
