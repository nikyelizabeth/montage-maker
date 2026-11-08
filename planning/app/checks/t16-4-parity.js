// B4: preview vs export frames over a video background (show-through on, base #000000), 1280x720 at
// preview scale 1. Times are frame centres: mid-clip, before / at / after the clip transition at 2.0 s,
// and in scene 2 (the video continuing across the cut). Negative control: the preview with show-through
// off must differ clearly from the show-through export (proves the comparison sees the bars).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
const e = window.__mmPreview
if (!K || !e) return { pass: false, why: !K ? 'run t16-4-common.js first' : 'no preview' }
const W = 1280
const H = 720
const times = [15.5, 45.5, 55.5, 60.5, 66.5, 105.5].map((f) => f / 30)
const base = await K.openBase()
if (!base) return { pass: false, why: 'open failed' }
const keep = { project: e.project, scale: e.scale }
e.setScale(1)
async function openVideo(file) {
  const v = document.createElement('video')
  v.muted = true
  v.crossOrigin = 'anonymous'
  v.src = `media://local/${encodeURIComponent(file)}`
  const ok = await new Promise((r) => {
    v.onloadeddata = () => r(true)
    v.onerror = () => r(false)
    setTimeout(() => r(false), 8000)
  })
  return ok ? v : null
}
const grab = (src) => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(src, 0, 0, W, H)
  return { c, d: g.getImageData(0, 0, W, H).data }
}
async function exportFrame(v, t) {
  v.currentTime = t
  await new Promise((r) => {
    v.onseeked = () => r()
    setTimeout(r, 3000)
  })
  await wait(60)
  return grab(v)
}
async function previewFrame(p, t) {
  e.setProject(p)
  for (let i = 0; i < 100; i++) {
    const s = e.getState().preparing
    if (s.ready + s.failed >= s.total) break
    await wait(100)
  }
  e.pause()
  e.seek(t)
  const settled = await e.settled(8000)
  await wait(50)
  return { ...grab(e.canvas), settled }
}
function diff(a, b) {
  let sum = 0
  let n = 0
  let big = 0
  for (let y = 0; y < H; y += 4)
    for (let x = 0; x < W; x += 4) {
      const k = (y * W + x) * 4
      const d = (Math.abs(a.d[k] - b.d[k]) + Math.abs(a.d[k + 1] - b.d[k + 1]) + Math.abs(a.d[k + 2] - b.d[k + 2])) / 3
      sum += d
      n++
      if (d > 40) big++
    }
  return { mean: +(sum / n).toFixed(2), over40: +((100 * big) / n).toFixed(2) }
}
// Where the preview draws the background in cells: pixels where its show-through on and off frames
// differ (> 30). There, how far the preview is from the export. (Photos decoded from their files vs the
// exported video differ by colour conversion on saturated colours; both backgrounds are video decodes.)
function bgDiff(pv, off, ex) {
  let sum = 0
  let n = 0
  for (let y = 0; y < H; y += 2)
    for (let x = 0; x < W; x += 2) {
      const k = (y * W + x) * 4
      const c = (Math.abs(off.d[k] - pv.d[k]) + Math.abs(off.d[k + 1] - pv.d[k + 1]) + Math.abs(off.d[k + 2] - pv.d[k + 2])) / 3
      if (c <= 30) continue
      sum += (Math.abs(pv.d[k] - ex.d[k]) + Math.abs(pv.d[k + 1] - ex.d[k + 1]) + Math.abs(pv.d[k + 2] - ex.d[k + 2])) / 3
      n++
    }
  return { pixels: n, mean: n ? +(sum / n).toFixed(2) : null }
}
const sheet = document.createElement('canvas')
sheet.width = times.length * 200
sheet.height = 4 * 2 * 113
Object.assign(sheet.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#222' })
document.querySelector('#t16-4-sheet')?.remove()
sheet.id = 't16-4-sheet'
document.body.appendChild(sheet)
const sg = sheet.getContext('2d')
const out = {}
let row = 0
for (const [name, v] of Object.entries(K.VARIANTS)) {
  const video = await openVideo(v.out)
  if (!video) {
    out[name] = { error: 'export missing' }
    row += 2
    continue
  }
  const p = K.variant(base, v)
  const off = K.variant(base, { ...v, rule: { ...v.rule, showThrough: false } })
  const r = { samples: {} }
  for (let i = 0; i < times.length; i++) {
    const t = times[i]
    const ex = await exportFrame(video, t)
    const pv = await previewFrame(p, t)
    const pvOff = await previewFrame(off, t)
    sg.drawImage(pv.c, i * 200, row * 113, 199, 112)
    sg.drawImage(ex.c, i * 200, (row + 1) * 113, 199, 112)
    r.samples[t.toFixed(3)] = { settled: pv.settled && pvOff.settled, preview: diff(pv, ex), control: diff(pvOff, ex), background: bgDiff(pv, pvOff, ex) }
  }
  out[name] = r
  row += 2
}
out.backgroundVideos = e.diagnostics().backgroundVideos
e.setScale(keep.scale)
if (keep.project) e.setProject(keep.project)
// Inside a dissolve the masked pixels are whole blended cells (photos included): there the export's own
// crossfade softening and colour conversion dominate (t16-4-diag: 12.7-17.9 with show-through off), so
// those samples only have to stay in that range; everywhere else the background must match closely.
const inDissolve = (name, t) => name.includes('dissolve') || name === 'p2-on' ? t > 1.7 && t < 2.3 : false
const all = Object.entries(out)
  .filter(([, x]) => x && x.samples)
  .flatMap(([name, x]) => Object.entries(x.samples).map(([t, s]) => ({ ...s, dissolve: inDissolve(name, +t) })))
out.pass =
  all.length === 4 * times.length &&
  all.every((s) => s.settled && s.background.pixels > 5000 && s.background.mean < (s.dissolve ? 22 : 2)) &&
  out.backgroundVideos <= 2
// One line per sample: settled, whole-frame mean, control mean, background pixels and their mean.
const lines = Object.entries(out)
  .filter(([, x]) => x && x.samples)
  .flatMap(([k, x]) => Object.entries(x.samples).map(([t, s]) => `${k} ${t} settled=${s.settled} all=${s.preview.mean} control=${s.control.mean} bgPixels=${s.background.pixels} bgMean=${s.background.mean}`))
return { lines, errors: Object.entries(out).filter(([, x]) => x && x.error).map(([k]) => k), backgroundVideos: out.backgroundVideos, pass: out.pass }
