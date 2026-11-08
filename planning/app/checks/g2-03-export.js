// G2: export the project twice (stacking as it is now = panel 5 behind panel 4; then after Undo = panel 5 on top) and compare
// the 1.0 s export frame with the Preview frame at the same time: whole-frame mean/max difference and two probe pixels.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const W = 1920
const H = 1080
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, outputDir: 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\g2out' })
const sc = () => e.project.arrangement.scenes[0]
const run = async (name) => {
  const project = JSON.parse(JSON.stringify(e.project))
  const id = await window.api.addRenderJob(project, [], { scope: 'all', name, collision: 'replace' })
  let job = null
  for (let i = 0; i < 240; i++) {
    await wait(500)
    job = (await window.api.jobs.list()).find((j) => j.id === id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  if (job?.status !== 'done') return { pass: false, status: job?.status, error: job?.error ?? null }
  const file = job.outputs[0]
  const v = document.createElement('video')
  v.muted = true
  v.crossOrigin = 'anonymous'
  v.src = `media://local/${encodeURIComponent(file)}`
  const ok = await new Promise((r) => { v.onloadeddata = () => r(true); v.onerror = () => r(false); setTimeout(() => r(false), 8000) })
  if (!ok) return { pass: false, why: 'export not loadable', file }
  const t = 30.5 / 30
  v.currentTime = t
  await new Promise((r) => { v.onseeked = () => r(); setTimeout(r, 3000) })
  await wait(100)
  const grab = (src) => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = H
    const g = c.getContext('2d', { willReadFrequently: true })
    g.drawImage(src, 0, 0, W, H)
    return g.getImageData(0, 0, W, H).data
  }
  const keep = e.scale
  e.setScale(1)
  e.pause()
  e.seek(t)
  const settled = await e.settled(8000)
  await wait(150)
  const pv = grab(e.canvas)
  const ex = grab(v)
  e.setScale(keep)
  let sum = 0
  let max = 0
  let n = 0
  let big = 0
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) for (let c = 0; c < 3; c++) {
    const d = Math.abs(pv[(y * W + x) * 4 + c] - ex[(y * W + x) * 4 + c])
    sum += d; n++; if (d > max) max = d; if (d > 8) big++
  }
  const px = (d, fx, fy) => { const x = Math.round(fx * W); const y = Math.round(fy * H); return [0, 1, 2].map((c) => d[(y * W + x) * 4 + c]) }
  return { pass: settled && sum / n < 3, settled, file, z: sc().panels.map((q) => q.z ?? null), meanAbsDiff: +(sum / n).toFixed(3), maxDiff: max, pixelsOver8: big, samples: n / 3,
    p5_and_p4: { at: [0.6, 0.6], preview: px(pv, 0.6, 0.6), export: px(ex, 0.6, 0.6) }, p5_and_p1: { at: [0.4, 0.4], preview: px(pv, 0.4, 0.4), export: px(ex, 0.4, 0.4) } }
}
const after = await run('g2-after')
document.querySelector('button[title^="Undo"]')?.click()
await wait(900)
const before = await run('g2-before')
await window.api.setSettings({ ...settings })
return { after, before }
