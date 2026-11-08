// B4 diagnosis 2: preview frame F inside the clip dissolve vs export frames F-1, F, F+1 (show-through off).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
const e = window.__mmPreview
const W = 1280
const H = 720
const base = await K.openBase()
const keep = e.scale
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
const at = async (t) => {
  v.currentTime = t
  await new Promise((r) => {
    v.onseeked = r
    setTimeout(r, 3000)
  })
  await wait(60)
  return grab(v)
}
const d = (a, b) => {
  let s = 0
  let n = 0
  for (let y = 60; y < H - 60; y += 3)
    for (let x = 0; x < W; x += 3) {
      const k = (y * W + x) * 4
      s += (Math.abs(a[k] - b[k]) + Math.abs(a[k + 1] - b[k + 1]) + Math.abs(a[k + 2] - b[k + 2])) / 3
      n++
    }
  return +(s / n).toFixed(2)
}
const p = K.variant(base, { rule: K.bg({ showThrough: false }), transition: K.tx('dissolve'), base: '#13579b' })
e.setProject(p)
const out = {}
for (const F of [52, 56, 60, 64]) {
  e.pause()
  e.seek((F + 0.5) / 30)
  await e.settled(8000)
  const pv = grab(e.canvas)
  out[F] = { prev: d(pv, await at((F - 0.5) / 30)), same: d(pv, await at((F + 0.5) / 30)), next: d(pv, await at((F + 1.5) / 30)) }
}
e.setScale(keep)
return out
