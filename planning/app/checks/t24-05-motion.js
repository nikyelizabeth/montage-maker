// T24: the 240 fps export's frames during the radial wipe (around 1.0 s of the file) are distinct: frames
// 1/240 s apart differ (real motion, not repeats), while two frames in a still photo stretch (0.3 s) don't.
// Draws a strip of wipe frames for the screenshot.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t24\\out\\t24-hevc-240.mp4'
const v = document.createElement('video')
v.muted = true
v.crossOrigin = 'anonymous'
v.src = `media://local/${encodeURIComponent(FILE)}`
const ok = await new Promise((r) => {
  v.onloadeddata = () => r(true)
  v.onerror = () => r(false)
  setTimeout(() => r(false), 10000)
})
if (!ok) return { pass: false, loaded: false, error: v.error?.message ?? null }
const c = document.createElement('canvas')
c.width = 640
c.height = 180
const g = c.getContext('2d', { willReadFrequently: true })
const strip = document.createElement('canvas')
strip.width = 4 * 320
strip.height = 2 * 90
Object.assign(strip.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#000' })
document.querySelector('#t24-strip')?.remove()
strip.id = 't24-strip'
document.body.appendChild(strip)
const sg = strip.getContext('2d')
const grab = async (t) => {
  v.currentTime = t
  await new Promise((r) => { v.onseeked = () => r(); setTimeout(r, 3000) })
  await wait(60)
  g.drawImage(v, 0, 0, 640, 180)
  return g.getImageData(0, 0, 640, 180).data
}
const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) n += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return n / (a.length / 4) }
const step = 1 / 240
const wipe = []
const times = [0.8, 0.8 + step, 0.9, 0.9 + step, 1.0, 1.0 + step, 1.1, 1.1 + step]
const frames = []
for (const t of times) frames.push(await grab(t + step / 2))
for (let i = 0; i < times.length; i += 2) wipe.push(Number(diff(frames[i], frames[i + 1]).toFixed(2)))
for (let i = 0; i < times.length; i++) { const img = new ImageData(new Uint8ClampedArray(frames[i]), 640, 180); const tmp = document.createElement('canvas'); tmp.width = 640; tmp.height = 180; tmp.getContext('2d').putImageData(img, 0, 0); sg.drawImage(tmp, (i % 4) * 320, Math.floor(i / 4) * 90, 319, 89) }
const still = Number(diff(await grab(0.3 + step / 2), await grab(0.3 + step * 1.5)).toFixed(2))
const out = { loaded: true, size: `${v.videoWidth}x${v.videoHeight}`, duration: v.duration, wipeDiffs: wipe, stillDiff: still }
out.pass = v.videoWidth === 5120 && wipe.filter((d) => d > 0.05).length >= 3 && still < Math.max(...wipe)
return out
