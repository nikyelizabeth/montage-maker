// B4 diagnosis: is the larger preview/export difference inside a dissolve new with backgrounds? Compares
// the show-through-off export (base #13579b, cells padded with the colour) with its preview, and splits
// the difference into bar pixels (base colour in that export) and picture pixels.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
const e = window.__mmPreview
const W = 1280
const H = 720
const times = [45.5, 55.5, 60.5, 66.5].map((f) => f / 30)
const base = await K.openBase()
const keep = { project: e.project, scale: e.scale }
e.setScale(1)
const v = document.createElement('video')
v.muted = true
v.crossOrigin = 'anonymous'
v.src = `media://local/${encodeURIComponent(K.T + 't16-3\\out\\t16-3-p2-off.mp4')}`
await new Promise((r) => {
  v.onloadeddata = r
  setTimeout(r, 8000)
})
const grab = (src) => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(src, 0, 0, W, H)
  return g.getImageData(0, 0, W, H).data
}
const p = K.variant(base, { rule: K.bg({ showThrough: false }), transition: K.tx('dissolve'), base: '#13579b' })
const pOn = K.variant(base, { rule: K.bg({}), transition: K.tx('dissolve') })
const out = {}
for (const t of times) {
  v.currentTime = t
  await new Promise((r) => {
    v.onseeked = r
    setTimeout(r, 3000)
  })
  await wait(60)
  const ex = grab(v)
  e.setProject(p)
  e.pause()
  e.seek(t)
  await e.settled(8000)
  const pv = grab(e.canvas)
  // Rows inside the panels; columns across the whole frame.
  const acc = { bars: [0, 0], picture: [0, 0], all: [0, 0] }
  for (let y = 60; y < H - 60; y += 3)
    for (let x = 0; x < W; x += 3) {
      const k = (y * W + x) * 4
      const d = (Math.abs(pv[k] - ex[k]) + Math.abs(pv[k + 1] - ex[k + 1]) + Math.abs(pv[k + 2] - ex[k + 2])) / 3
      const bar = Math.abs(ex[k] - 0x13) < 10 && Math.abs(ex[k + 1] - 0x57) < 10 && Math.abs(ex[k + 2] - 0x9b) < 10
      for (const key of [bar ? 'bars' : 'picture', 'all']) {
        acc[key][0] += d
        acc[key][1]++
      }
    }
  out[t.toFixed(3)] = Object.fromEntries(Object.entries(acc).map(([k, [s, n]]) => [k, { mean: n ? +(s / n).toFixed(2) : null, n }]))
}
// The same frame with show-through on, for the screenshot: preview left, export right.
e.setProject(pOn)
e.seek(60.5 / 30)
await e.settled(8000)
const on = document.createElement('video')
on.muted = true
on.crossOrigin = 'anonymous'
on.src = `media://local/${encodeURIComponent(K.T + 't16-3\\out\\t16-3-p2-on.mp4')}`
await new Promise((r) => {
  on.onloadeddata = r
  setTimeout(r, 8000)
})
on.currentTime = 60.5 / 30
await new Promise((r) => {
  on.onseeked = r
  setTimeout(r, 3000)
})
const sheet = document.createElement('canvas')
sheet.width = 1280
sheet.height = 360
Object.assign(sheet.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#222' })
document.querySelector('#t16-4-sheet')?.remove()
sheet.id = 't16-4-sheet'
document.body.appendChild(sheet)
const sg = sheet.getContext('2d')
sg.drawImage(e.canvas, 0, 0, 640, 360)
sg.drawImage(on, 640, 0, 640, 360)
e.setScale(keep.scale)
return out
