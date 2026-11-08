// B2: reads the three exports back in the app window, samples the gutter between the two panels (the
// background shows there; 1280x720, gutter 72 px around x = 604..676) and a panel's letterbox bar, and
// lays frames out as a contact sheet for the screenshot (rows: photo, video, set; columns: times).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\out\\'
const times = [0.2, 1.0, 1.6, 2.4, 3.2, 3.6, 4.6]
const sheet = document.createElement('canvas')
sheet.width = 7 * 200
sheet.height = 3 * 113
Object.assign(sheet.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, background: '#000' })
document.querySelector('#t16-2-sheet')?.remove()
sheet.id = 't16-2-sheet'
document.body.appendChild(sheet)
const sg = sheet.getContext('2d')
const hex = (d) => '#' + [d[0], d[1], d[2]].map((v) => v.toString(16).padStart(2, '0')).join('')
const out = {}
const names = ['photo', 'video', 'set']
for (let row = 0; row < names.length; row++) {
  const name = names[row]
  const v = document.createElement('video')
  v.muted = true
  v.crossOrigin = 'anonymous'
  v.src = `media://local/${encodeURIComponent(OUT + `t16-2-${name}.mp4`)}`
  const ok = await new Promise((r) => {
    v.onloadeddata = () => r(true)
    v.onerror = () => r(false)
    setTimeout(() => r(false), 8000)
  })
  if (!ok) {
    out[name] = { loaded: false, error: v.error?.message ?? null }
    continue
  }
  const c = document.createElement('canvas')
  c.width = v.videoWidth
  c.height = v.videoHeight
  const g = c.getContext('2d', { willReadFrequently: true })
  const samples = {}
  for (let i = 0; i < times.length; i++) {
    v.currentTime = times[i]
    await new Promise((r) => {
      v.onseeked = () => r()
      setTimeout(r, 3000)
    })
    await wait(50)
    g.drawImage(v, 0, 0)
    samples[times[i]] = { gutter: hex(g.getImageData(640, 360, 1, 1).data), top: hex(g.getImageData(640, 20, 1, 1).data) }
    sg.drawImage(c, i * 200, row * 113, 199, 112)
  }
  out[name] = { loaded: true, size: `${v.videoWidth}x${v.videoHeight}`, duration: v.duration, samples }
}
// Photo background: the gutter isn't black. Video: picture then (trimmed at its end, 4 s source from 0.5 s) black.
// Set: red colour item first, then the photo, then the GIF (with sepia), cycling.
const black = (h) => h === '#000000' || parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16) < 30
const s = (n, t) => out[n]?.samples?.[t]?.gutter
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const dist = (a, b) => rgb(a).reduce((n, v, i) => n + Math.abs(v - rgb(b)[i]), 0)
out.pass =
  ['photo', 'video', 'set'].every((n) => out[n]?.loaded && Math.abs(out[n].duration - 5) < 0.1) &&
  times.every((t) => !black(s('photo', t))) &&
  !black(s('video', 0.2)) && !black(s('video', 3.2)) && black(s('video', 4.6)) &&
  // The colour item (sepia-filtered red) at 0.2 s comes back at 4.6 s (cycle); the photo item (1.5–3 s) differs.
  dist(s('set', 0.2), s('set', 4.6)) < 20 && dist(s('set', 0.2), s('set', 2.4)) > 80
return out
