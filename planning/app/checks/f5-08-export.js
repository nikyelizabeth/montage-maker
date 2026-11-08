// F5b: export the project (video layer + red colour layer at the current opacity) through the real job queue, then compare the
// 3 s export frame with the preview at that time: one pixel in the left bar and the mean over both bars (where only the background shows).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const H = window.__f5
const W = 1280
const HH = 720
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, outputDir: 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\f5\\out' })
const project = JSON.parse(JSON.stringify(e.project))
const id = await window.api.addRenderJob(project, [], { scope: 'all', name: 'f5-layers', collision: 'replace' })
let job = null
for (let i = 0; i < 240; i++) {
  await wait(500)
  job = (await window.api.jobs.list()).find((j) => j.id === id)
  if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
}
await window.api.setSettings({ ...settings })
if (job?.status !== 'done') return { pass: false, status: job?.status, error: job?.error ?? null }
const file = job.outputs[0]
const v = document.createElement('video')
v.muted = true
v.crossOrigin = 'anonymous'
v.src = `media://local/${encodeURIComponent(file)}`
const ok = await new Promise((r) => { v.onloadeddata = () => r(true); v.onerror = () => r(false); setTimeout(() => r(false), 8000) })
if (!ok) return { pass: false, why: 'export not loadable', file }
const t = 90.5 / 30
v.currentTime = t
await new Promise((r) => { v.onseeked = () => r(); setTimeout(r, 3000) })
await wait(100)
const grab = (src) => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = HH
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(src, 0, 0, W, HH)
  return g.getImageData(0, 0, W, HH).data
}
const keep = e.scale
e.setScale(1)
e.pause()
e.seek(t)
const settled = await e.settled(8000)
await wait(100)
const pv = grab(e.canvas)
const ex = grab(v)
e.setScale(keep)
const px = (d, x, y) => [0, 1, 2].map((c) => d[(y * W + x) * 4 + c])
let sum = 0
let n = 0
for (const [x0, x1] of [[4, 50], [1232, 1274]]) for (let y = 60; y < 660; y += 3) for (let x = x0; x < x1; x += 2) { for (let c = 0; c < 3; c++) sum += Math.abs(pv[(y * W + x) * 4 + c] - ex[(y * W + x) * 4 + c]); n += 3 }
const mean = +(sum / n).toFixed(2)
return { pass: settled && mean < 3, settled, file, point: { at: [30, 360], preview: px(pv, 30, 360), export: px(ex, 30, 360) }, bars: { meanAbsDiff: mean, samples: n / 3 }, opacity: H.stack().v.layers?.[0]?.opacity }
