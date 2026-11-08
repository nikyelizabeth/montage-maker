// B3: reads the 2-panel exports back in the window and compares the letterbox bars with the background
// itself. Bars = pixels in the base colour (#13579b) of the show-through-off export (its bars keep the
// base colour; inside a transition, where both clips have bars). The reference is the background video
// (clip.mp4, 720x1280, fill: cover-cropped to 1280x720, in 0, looping every 4 s) drawn on a canvas at
// the same time. Times are frame centres: 0.52 s, 1.52 s, inside the clip transition (2.02 s), 3.52 s
// (scene 2, the video continuing across the cut).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-3\\out\\'
const BGV = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-test\\samples\\clip.mp4'
const times = [15.5 / 30, 45.5 / 30, 60.5 / 30, 105.5 / 30]
const W = 1280
const H = 720
async function open(file) {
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
async function frame(v, t, draw) {
  v.currentTime = t
  await new Promise((r) => {
    v.onseeked = () => r()
    setTimeout(r, 3000)
  })
  await wait(60)
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  draw(g, v)
  return { c, d: g.getImageData(0, 0, W, H).data }
}
const whole = (g, v) => g.drawImage(v, 0, 0, W, H)
// Cover crop of a 720x1280 picture into 1280x720: the middle 405 rows.
const cover = (g, v) => g.drawImage(v, 0, (1280 - 405) / 2, 720, 405, 0, 0, W, H)
const vids = { on: await open(OUT + 't16-3-p2-on.mp4'), off: await open(OUT + 't16-3-p2-off.mp4'), wipe: await open(OUT + 't16-3-p2-wipe.mp4'), ref: await open(BGV) }
if (Object.values(vids).some((v) => !v)) return { pass: false, loaded: Object.fromEntries(Object.entries(vids).map(([k, v]) => [k, !!v])) }
const sheet = document.createElement('canvas')
sheet.width = times.length * 240
sheet.height = 4 * 135
Object.assign(sheet.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#000' })
document.querySelector('#t16-3-sheet')?.remove()
sheet.id = 't16-3-sheet'
document.body.appendChild(sheet)
const sg = sheet.getContext('2d')
const out = { durations: Object.fromEntries(Object.entries(vids).map(([k, v]) => [k, +v.duration.toFixed(2)])), samples: {} }
for (let i = 0; i < times.length; i++) {
  const t = times[i]
  const off = await frame(vids.off, t, whole)
  const on = await frame(vids.on, t, whole)
  const wipe = await frame(vids.wipe, t, whole)
  const ref = await frame(vids.ref, t % 4, cover)
  ;[on, off, wipe, ref].forEach((f, row) => sg.drawImage(f.c, i * 240, row * 135, 239, 134))
  // Inside the two panels only (gutter 10 %: panel area from about 7 % to 93 % of each side).
  let n = 0
  const diff = { on: 0, off: 0, wipe: 0 }
  for (let y = 60; y < H - 60; y += 6)
    for (let x = 70; x < W - 70; x += 6) {
      const k = (y * W + x) * 4
      // Bars of the show-through-off export: its base colour #13579b.
      if (Math.abs(off.d[k] - 0x13) > 8 || Math.abs(off.d[k + 1] - 0x57) > 8 || Math.abs(off.d[k + 2] - 0x9b) > 8) continue
      n++
      for (const [name, f] of [['on', on], ['off', off], ['wipe', wipe]]) diff[name] += (Math.abs(f.d[k] - ref.d[k]) + Math.abs(f.d[k + 1] - ref.d[k + 1]) + Math.abs(f.d[k + 2] - ref.d[k + 2])) / 3
    }
  out.samples[t.toFixed(3)] = { barPixels: n, meanDiff: Object.fromEntries(Object.entries(diff).map(([k, v]) => [k, n ? +(v / n).toFixed(1) : null])) }
}
// Bars show the background (close to the reference) with show-through on, in both transitions; the base colour (far) with it off.
const s = Object.values(out.samples)
out.pass = s.every((x) => x.barPixels > 500 && x.meanDiff.on < 12 && x.meanDiff.wipe < 12 && x.meanDiff.off > 3 * x.meanDiff.on) && Object.values(out.durations).slice(0, 3).every((d) => Math.abs(d - 5) < 0.1)
return out
