// B4: preview vs the B2 exports (made before show-through, so the preview uses showThrough: false):
// a photo (Fill), a video (Blur fit, in 0.5 s, trimmed at its end) and a set (colour / photo / GIF every
// 1.5 s, Fit, sepia, dissolves between items). Compared where the preview draws the background (pixels
// that differ from the same frame with the background off).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
const e = window.__mmPreview
const W = 1280
const H = 720
const base = await K.openBase()
const keep = { project: e.project, scale: e.scale }
e.setScale(1)
const rules = {
  photo: { pick: 'single', options: [{ kind: 'media', sourceId: 'bgp' }], fit: 'fill' },
  video: { pick: 'single', options: [{ kind: 'media', sourceId: 'bgv' }], fit: 'blur', end: 'trim', in: 0.5 },
  set: {
    pick: 'cycle',
    options: [{ kind: 'color', color: '#cc2233' }, { kind: 'media', sourceId: 'bgp' }, { kind: 'media', sourceId: 'bgg' }],
    unit: 'interval',
    interval: 1.5,
    fit: 'fit',
    filter: { pick: 'single', options: [[{ name: 'sepia' }]] },
    transition: { pick: 'single', options: [{ kind: 'dissolve', duration: 0.4 }] }
  }
}
const times = [15.5, 44.5, 75.5, 105.5, 137.5].map((f) => f / 30)
const grab = (src) => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  g.drawImage(src, 0, 0, W, H)
  return { c, d: g.getImageData(0, 0, W, H).data }
}
async function preview(p, t) {
  e.setProject(p)
  for (let i = 0; i < 100; i++) {
    const s = e.getState().preparing
    if (s.ready + s.failed >= s.total) break
    await wait(100)
  }
  e.pause()
  e.seek(t)
  const ok = await e.settled(8000)
  return { ...grab(e.canvas), ok }
}
const sheet = document.createElement('canvas')
sheet.width = times.length * 240
sheet.height = 6 * 135
Object.assign(sheet.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#222' })
document.querySelector('#t16-4-sheet')?.remove()
sheet.id = 't16-4-sheet'
document.body.appendChild(sheet)
const sg = sheet.getContext('2d')
const lines = []
let row = 0
let pass = true
for (const [name, rule] of Object.entries(rules)) {
  const v = document.createElement('video')
  v.muted = true
  v.crossOrigin = 'anonymous'
  v.src = `media://local/${encodeURIComponent(K.T + `t16-2\\out\\t16-2-${name}.mp4`)}`
  const loaded = await new Promise((r) => {
    v.onloadeddata = () => r(true)
    v.onerror = () => r(false)
    setTimeout(() => r(false), 8000)
  })
  if (!loaded) {
    lines.push(`${name}: export missing`)
    pass = false
    continue
  }
  const p = K.variant(base, { rule: { ...rule, showThrough: false } })
  const none = { ...base, render: { ...base.render, effects: { ...(base.render.effects ?? {}), background: { mode: 'off' } } } }
  for (let i = 0; i < times.length; i++) {
    const t = times[i]
    v.currentTime = t
    await new Promise((r) => {
      v.onseeked = r
      setTimeout(r, 3000)
    })
    await wait(60)
    const ex = grab(v)
    const pv = await preview(p, t)
    const off = await preview(none, t)
    sg.drawImage(pv.c, i * 240, row * 135, 239, 134)
    sg.drawImage(ex.c, i * 240, (row + 1) * 135, 239, 134)
    let sum = 0
    let n = 0
    for (let y = 0; y < H; y += 2)
      for (let x = 0; x < W; x += 2) {
        const k = (y * W + x) * 4
        if ((Math.abs(off.d[k] - pv.d[k]) + Math.abs(off.d[k + 1] - pv.d[k + 1]) + Math.abs(off.d[k + 2] - pv.d[k + 2])) / 3 <= 30) continue
        sum += (Math.abs(pv.d[k] - ex.d[k]) + Math.abs(pv.d[k + 1] - ex.d[k + 1]) + Math.abs(pv.d[k + 2] - ex.d[k + 2])) / 3
        n++
      }
    const mean = n ? +(sum / n).toFixed(2) : null
    lines.push(`${name} ${t.toFixed(3)} settled=${pv.ok} bgPixels=${n} bgMean=${mean}`)
    // Photos decoded from their file differ from the exported video by colour conversion as panel photos do (about 7.2).
    if (!pv.ok || (n > 2000 && mean > (name === 'photo' ? 9 : 3))) pass = false
  }
  row += 2
}
e.setScale(keep.scale)
if (keep.project) e.setProject(keep.project)
return { lines, pass }
