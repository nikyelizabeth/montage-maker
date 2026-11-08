// §23 parts: reads the two exported parts in a <video> inside the app and samples the script's plate
// (box x 5–65 %, y 5–35 %) at part 1's last frame and part 2's frames 0, 3, 6, 15 (= 2.5, 2.6, 2.7,
// 3.0 s of the montage), and the repeating title's plate (y 65–95 %) at part 2's frame 0. Expected:
// block 3's fade-in carries on across the boundary (part 2 starts mid-fade, darker by frame 6),
// the title's 2nd appearance (2–3 s) shows at part 2's first frame. Shows the frames on the page.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:/Users/nickh/AppData/Local/Temp/mm-c/t13/out/'
const fps = 30
const load = (name) =>
  new Promise((res, rej) => {
    const v = document.createElement('video')
    v.muted = true
    v.preload = 'auto'
    v.onloadeddata = () => res(v)
    v.onerror = () => rej(new Error(`cannot load ${name}: ${v.error?.message ?? v.error?.code}`))
    v.src = 'file:///' + OUT + name
  })
const seek = (v, t) => new Promise((res) => { v.onseeked = () => res(); v.currentTime = t })
const c = document.createElement('canvas')
c.width = 1280
c.height = 720
const g = c.getContext('2d', { willReadFrequently: true })
const lumaOf = (x, y, w, h) => {
  const d = g.getImageData(x, y, w, h).data
  let s = 0
  for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
  return Math.round(s / (d.length / 4))
}
let v1, v2
try {
  v1 = await load('t13-parts_part_001_of_002.mp4')
  v2 = await load('t13-parts_part_002_of_002.mp4')
} catch (e) {
  return { pass: false, why: String(e) }
}
const strip = document.createElement('div')
strip.style.cssText = 'position:fixed;left:0;top:0;z-index:99999;background:#000;display:flex;gap:4px;padding:4px'
document.body.appendChild(strip)
const shot = async (v, n, label) => {
  await seek(v, (n + 0.5) / fps)
  await wait(50)
  g.drawImage(v, 0, 0, 1280, 720)
  const r = { label, script: lumaOf(100, 60, 560, 160), title: lumaOf(100, 500, 560, 160) }
  const im = document.createElement('canvas')
  im.width = 320
  im.height = 180
  im.getContext('2d').drawImage(c, 0, 0, 320, 180)
  const box = document.createElement('div')
  box.style.cssText = 'color:#fff;font:12px sans-serif'
  box.append(im, document.createElement('br'), label)
  strip.appendChild(box)
  return r
}
const d1 = v1.duration
const d2 = v2.duration
const out = { durations: [+d1.toFixed(3), +d2.toFixed(3)] }
out.samples = [
  await shot(v1, Math.round(d1 * fps) - 1, 'part 1 last (2.47 s)'),
  await shot(v2, 0, 'part 2 f0 (2.50 s)'),
  await shot(v2, 3, 'part 2 f3 (2.60 s)'),
  await shot(v2, 6, 'part 2 f6 (2.70 s)'),
  await shot(v2, 15, 'part 2 f15 (3.00 s)')
]
out.firstFrame = await shot(v1, 0, 'part 1 f0 (0.00 s)')
const [last1, f0, f3, f6, f15] = out.samples
// Fade continues: part 2 opens close to part 1's last frame and the plate keeps darkening to frame 6
// (fade ends 2.7 s). Frame 15 (3.0 s) is scene 2, a different picture behind: shown, not compared.
out.continuous = Math.abs(f0.script - last1.script) <= 25
out.fading = last1.script >= f0.script && f0.script > f3.script && f3.script > f6.script
out.notRestarted = f0.script < out.firstFrame.script - 20
out.titleAtBoundary = Math.abs(f0.title - last1.title) <= 25
out.f15 = f15
out.pass = out.continuous && out.fading && out.titleAtBoundary
setTimeout(() => strip.remove(), 8000)
return out
