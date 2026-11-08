// F4b: export the 3-GIF project (still, animated, zero-delay) through the real job queue at a small size.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\f4bout'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, outputDir: OUT })
const base = window.__mmPreview.project
const p = { ...base, render: { ...base.render, resolution: '640x360', fps: 30, format: 'mp4-h264', batchCount: 1 } }
const id = await window.api.addRenderJob(p, [], { scope: 'all', name: 'f4b', collision: 'replace' })
let job = null
for (let i = 0; i < 240; i++) {
  await wait(500)
  job = (await window.api.jobs.list()).find((j) => j.id === id)
  if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
}
const file = job?.outputs?.[0] ?? null
const probe = job?.status === 'done' && file ? await window.api.split.probe(file) : null
await window.api.setSettings({ ...(await window.api.getSettings()), outputDir: settings.outputDir })
return { status: job?.status, error: job?.error ?? null, file, duration: probe?.source?.duration ?? null, frames: probe?.source?.frames ?? null, scenes: base.arrangement.scenes.length, dur: base.arrangement.duration }
