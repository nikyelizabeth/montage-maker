// B3: exports through the real job queue (isolated data, output in %TEMP%\mm-c\t16-3\out).
// 2 panels (1280x720, contain photos with bars): video background with show-through on / off, with a
// dissolve and with a radial wipe between clips. 16 and 64 panels (1920x1080): show-through off then
// on, each with its own in-point so both make a fresh background segment (timing comparison).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const T = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\'
const OUT = T + 't16-3\\out'
const settings = await window.api.getSettings()
if (!settings) return { pass: false, why: 'locked' }
const bg = (more) => ({ pick: 'single', options: [{ kind: 'media', sourceId: 'bgv' }], fit: 'fill', end: 'loop', ...more })
const tx = (kind) => ({ mode: 'override', value: { pick: 'single', options: [{ kind, duration: 0.6 }] } })
// Timing runs only (`?timing`): a size no earlier run used, so every clip and background segment is new.
const TIMING = window.__t163timing ?? null
window.__t163timing = null
const all = [
  { file: T + 't16-2\\bg.montage.json', name: 'p2-on', rule: bg({}), transition: tx('dissolve') },
  // An unusual base colour, so its bars can be told from dark parts of the photos.
  { file: T + 't16-2\\bg.montage.json', name: 'p2-off', rule: bg({ showThrough: false }), transition: tx('dissolve'), base: '#13579b' },
  { file: T + 't16-2\\bg.montage.json', name: 'p2-wipe', rule: bg({}), transition: tx('radialWipe') },
  { file: T + 't16-3\\p16.montage.json', name: 'p16-off', rule: bg({ in: 0.1, showThrough: false }) },
  { file: T + 't16-3\\p16.montage.json', name: 'p16-on', rule: bg({ in: 0.2 }) },
  { file: T + 't16-3\\p64.montage.json', name: 'p64-off', rule: bg({ in: 0.3, showThrough: false }) },
  { file: T + 't16-3\\p64.montage.json', name: 'p64-on', rule: bg({ in: 0.4 }) }
]
const runs = TIMING ? all.filter((r) => !r.name.startsWith('p2')).map((r) => ({ ...r, resolution: TIMING })) : all
const files = [...new Set(runs.map((r) => r.file))]
await window.api.setSettings({ ...settings, outputDir: OUT, ui: { ...settings.ui, recent: [...files, ...settings.ui.recent.filter((f) => !files.includes(f))] } })
const results = {}
for (const r of runs) {
  const opened = await window.api.openRecent(r.file)
  if (!opened || opened.error || !opened.project) {
    results[r.name] = { error: 'open failed' }
    continue
  }
  const base = opened.project
  const effects = { ...(base.render.effects ?? {}), background: { mode: 'override', value: r.rule }, ...(r.transition ? { transition: r.transition } : {}) }
  const p = { ...base, render: { ...base.render, effects, ...(r.resolution ? { resolution: r.resolution } : {}), ...(r.base ? { background: r.base } : {}) } }
  const t0 = Date.now()
  const id = await window.api.addRenderJob(p, [], { scope: 'all', name: `t16-3-${r.name}`, collision: 'replace' })
  let job = null
  for (let i = 0; i < 1800; i++) {
    await wait(500)
    job = (await window.api.jobs.list()).find((j) => j.id === id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  const m = job?.measured?.[0]
  results[r.name] = {
    resolution: p.render.resolution,
    status: job?.status,
    error: job?.error ?? null,
    wallMs: Date.now() - t0,
    ms: m?.ms ?? null,
    segmentBytes: m?.segmentBytes ?? null,
    estimate: job?.estimate?.batches?.[0]?.stages ?? null,
    scenes: base.arrangement.scenes.length,
    panels: base.arrangement.scenes[0]?.panels.length,
    duration: base.arrangement.duration
  }
}
await window.api.setSettings({ ...settings })
results.pass = runs.every((r) => results[r.name]?.status === 'done')
return results
