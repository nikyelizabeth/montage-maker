// B2: the scene-transition and single-scene exports show the video background in the gutter throughout
// (looping, so never the black base colour), including inside the scene transition (around 3 s).
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\out\\'
const times = [0.2, 1.5, 2.85, 3.0, 3.15, 4.6]
const out = {}
for (const name of ['join', 'single']) {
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
    out[name] = { loaded: false }
    continue
  }
  const c = document.createElement('canvas')
  c.width = v.videoWidth
  c.height = v.videoHeight
  const g = c.getContext('2d', { willReadFrequently: true })
  const samples = {}
  for (const t of times) {
    v.currentTime = t
    await new Promise((r) => {
      v.onseeked = () => r()
      setTimeout(r, 3000)
    })
    g.drawImage(v, 0, 0)
    const d = g.getImageData(640, 360, 1, 1).data
    samples[t] = [d[0], d[1], d[2]]
  }
  out[name] = { duration: v.duration, samples }
}
out.pass = ['join', 'single'].every((n) => out[n].samples && Math.abs(out[n].duration - 5) < 0.1 && Object.values(out[n].samples).every((p) => p[0] + p[1] + p[2] > 60))
return out
