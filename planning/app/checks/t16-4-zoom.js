// B4 diagnosis: one frame large (preview | export | difference x4) for a variant and time, set in
// window.__t164zoom = { name, t } before running (defaults: mix-wipe at 2.217 s).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
const e = window.__mmPreview
const { name, t } = window.__t164zoom ?? { name: 'mix-wipe', t: 66.5 / 30 }
const W = 1280
const H = 720
const base = await K.openBase()
const keep = e.scale
e.setScale(1)
const v = document.createElement('video')
v.muted = true
v.crossOrigin = 'anonymous'
v.src = `media://local/${encodeURIComponent(K.VARIANTS[name].out)}`
await new Promise((r) => {
  v.onloadeddata = r
  setTimeout(r, 8000)
})
v.currentTime = t
await new Promise((r) => {
  v.onseeked = r
  setTimeout(r, 3000)
})
await wait(80)
const p = K.variant(base, K.VARIANTS[name])
e.setProject(p)
e.pause()
e.seek(t)
await e.settled(8000)
const grab = (src) => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(src, 0, 0, W, H)
  return { c, g, d: g.getImageData(0, 0, W, H) }
}
const pv = grab(e.canvas)
const ex = grab(v)
const df = grab(pv.c)
for (let k = 0; k < df.d.data.length; k += 4) for (let i = 0; i < 3; i++) df.d.data[k + i] = Math.min(255, 4 * Math.abs(pv.d.data[k + i] - ex.d.data[k + i]))
df.g.putImageData(df.d, 0, 0)
const sheet = document.createElement('canvas')
sheet.width = 1440
sheet.height = 810
Object.assign(sheet.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#222' })
document.querySelector('#t16-4-sheet')?.remove()
sheet.id = 't16-4-sheet'
document.body.appendChild(sheet)
const sg = sheet.getContext('2d')
sg.drawImage(pv.c, 0, 0, 720, 405)
sg.drawImage(ex.c, 720, 0, 720, 405)
sg.drawImage(df.c, 0, 405, 720, 405)
e.setScale(keep)
const s0 = p.arrangement.scenes.find((s) => s.start <= t && t < s.start + s.duration)
return { name, t, clips: s0?.panels.map((pn) => pn.clips.map((c) => [c.sourceId, c.start, c.duration, !!c.crop])) }
