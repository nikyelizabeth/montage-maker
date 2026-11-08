// T24: two 2-second 5120×1440 MP4 · HEVC exports (60 and 240 fps) of the open project through the real job
// queue, 1–3 s so the radial wipe at 2 s (project transition, 0.6 s) is inside; output in %TEMP%\mm-c\t24\out.
// Each file is probed with FFprobe (Split / Trim's probe): size, frame rate, frame count, codec.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t24\\out'
document.querySelectorAll('.modal button').forEach((b) => b.textContent.trim() === 'Cancel' && b.click())
await wait(300)
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, outputDir: OUT })
const base = window.__mmPreview.project
const tx = { mode: 'override', value: { pick: 'single', options: [{ kind: 'radialWipe', duration: 0.6 }] } }
const results = {}
for (const fps of [60, 240]) {
  const p = { ...base, render: { ...base.render, resolution: '5120x1440', fps, format: 'mp4-hevc', batchCount: 1, effects: { ...(base.render.effects ?? {}), transition: tx } } }
  const t0 = Date.now()
  const id = await window.api.addRenderJob(p, [], { scope: 'range', range: { start: 1, end: 3 }, name: `t24-hevc-${fps}`, collision: 'replace' })
  let job = null
  for (let i = 0; i < 1200; i++) {
    await wait(500)
    job = (await window.api.jobs.list()).find((j) => j.id === id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  const file = job?.outputs?.[0] ?? `${OUT}\\t24-hevc-${fps}.mp4`
  const probe = job?.status === 'done' ? await window.api.split.probe(file) : null
  const v = probe?.source?.streams?.find((s) => s.type === 'video' || s.kind === 'video') ?? probe?.source?.streams?.[0]
  results[fps] = {
    status: job?.status,
    error: job?.error ?? null,
    seconds: Math.round((Date.now() - t0) / 1000),
    stages: job?.stages ?? null,
    note: job?.note ?? job?.detail ?? null,
    file,
    probe: probe?.source ? { fps: probe.source.fps, frames: probe.source.frames, duration: probe.source.duration, vfr: probe.source.vfr, video: v ? { codec: v.codec, width: v.width, height: v.height } : null } : (probe?.error ?? null)
  }
}
await window.api.setSettings({ ...(await window.api.getSettings()), outputDir: settings.outputDir })
const ok = (fps) => {
  const r = results[fps]
  return r.status === 'done' && r.probe?.video?.width === 5120 && r.probe?.video?.height === 1440 && Math.abs((r.probe?.fps ?? 0) - fps) < 0.01 && /hevc/.test(r.probe?.video?.codec ?? '') && Math.abs(r.probe.duration - 2) < 0.1
}
results.pass = ok(60) && ok(240)
return results
