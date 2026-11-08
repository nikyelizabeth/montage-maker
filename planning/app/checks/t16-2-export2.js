// B2: the other compose paths with a video background: a scene transition (both scenes' background
// inputs in one graph) and a single-scene montage (one pass with the final encoder).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\out'
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\bg.montage.json'
const settings = await window.api.getSettings()
await window.api.setSettings({ ...settings, outputDir: OUT, ui: { ...settings.ui, recent: [FILE, ...settings.ui.recent.filter((f) => f !== FILE)] } })
const opened = await window.api.openRecent(FILE)
if (!opened?.project) return { pass: false, why: 'open failed', opened }
const base = opened.project
const bg = { mode: 'override', value: { pick: 'single', options: [{ kind: 'media', sourceId: 'bgv' }], fit: 'fill', end: 'loop' } }
const variants = {
  join: { ...base, render: { ...base.render, effects: { ...(base.render.effects ?? {}), background: bg }, transitions: { clips: { kind: 'cut', duration: 0 }, scenes: { kind: 'dissolve', duration: 0.6 } } } },
  single: { ...base, render: { ...base.render, autoLayout: { ...base.render.autoLayout, enabled: false }, effects: { ...(base.render.effects ?? {}), background: bg } } }
}
const results = {}
for (const [name, p0] of Object.entries(variants)) {
  // The single-scene variant gets its arrangement generated again for its settings.
  const p = name === 'single' ? { ...p0, arrangement: undefined } : p0
  const id = await window.api.addRenderJob(p, [], { scope: 'all', name: `t16-2-${name}`, collision: 'replace' })
  let job = null
  for (let i = 0; i < 600; i++) {
    await wait(500)
    job = (await window.api.jobs.list()).find((j) => j.id === id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  results[name] = { status: job?.status, error: job?.error ?? null, outputs: job?.outputs ?? [] }
}
await window.api.setSettings({ ...settings })
results.pass = Object.values(results).every((r) => r.status === 'done' && r.outputs.length === 1)
return results
