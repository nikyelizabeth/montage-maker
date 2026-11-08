// B2: exports the test project three times through the real job queue (isolated data, output in
// %TEMP%\mm-c\t16-2\out): a photo background, a video background (continuing across scenes, trimmed
// in the last one) and a background set (colour / photo / GIF every 1.5 s with dissolves).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\out'
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\bg.montage.json'
const settings = await window.api.getSettings()
if (!settings) return { pass: false, why: 'locked' }
// Output into the temp folder; the test project into the (isolated) recent list so it can be read back as saved.
await window.api.setSettings({ ...settings, outputDir: OUT, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
if (!opened || opened.error || !opened.project) return { pass: false, why: 'open failed', opened }
const base = opened.project
const variants = {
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
const results = {}
for (const [name, rule] of Object.entries(variants)) {
  const p = { ...base, render: { ...base.render, effects: { ...(base.render.effects ?? {}), background: { mode: 'override', value: rule } } } }
  const check = await window.api.checkRender(p)
  const id = await window.api.addRenderJob(p, [], { scope: 'all', name: `t16-2-${name}`, collision: 'replace' })
  let job = null
  for (let i = 0; i < 600; i++) {
    await wait(500)
    job = (await window.api.jobs.list()).find((j) => j.id === id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  results[name] = {
    check: { missing: check?.missing?.length ?? null, corrupt: check?.corrupt?.length ?? null },
    status: job?.status,
    error: job?.error ?? null,
    outputs: job?.outputs ?? [],
    stages: job?.stages ?? null,
    estimate: job?.estimate ? JSON.stringify(job.estimate).slice(0, 400) : null,
    scenes: base.arrangement.scenes.map((s) => [s.start, s.duration, s.panels.length])
  }
}
await window.api.setSettings({ ...settings })
results.pass = Object.values(results).every((r) => r.status === 'done' && r.outputs.length === 1)
return results
