// §23 parts: export bg.montage.json (2 scenes, a colour background) in 2 equal parts through the real job
// queue, with a script whose block 3 (2.2–3.3 s) crosses the 2.5 s boundary inside its 0.5 s fade-in, and a
// repeating title (every 2 s for 1 s) whose 2nd appearance (2–3 s) crosses it. Output in %TEMP%\mm-c\t13\out; frames are read by t13-02-frames.mjs.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const OUT = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t13\\out'
const FILE = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\bg.montage.json'
const settings = await window.api.getSettings()
const opened = await window.api.openRecent(FILE)
if (!opened || opened.error || !opened.project) return { pass: false, why: 'open failed' }
const base = opened.project
const style = { font: 'Segoe UI', size: 140, weight: 800, italic: false, color: '#ffffff', align: 'center', lineHeight: 1.1, box: { color: '#000000', opacity: 1, padding: 10, radius: 0 } }
const blocks = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE'].map((text, i) => ({ id: `b${i + 1}`, text }))
const script = { id: 'S', name: 'Script', kind: 'script', target: 'frame', start: 0, x: 0.05, y: 0.05, w: 0.6, h: 0.3, blocks, perBlock: 1.1, gap: 0, fadeIn: 0.5, style }
const title = { id: 'R', name: 'Repeat', kind: 'title', target: 'frame', start: 0, x: 0.05, y: 0.65, w: 0.6, h: 0.3, blocks: [{ id: 'b1', text: 'AGAIN' }], perBlock: 1, gap: 0, style, schedule: { mode: 'seconds', every: 2, duration: 1 } }
const p = {
  ...base,
  render: { ...base.render, effects: { ...(base.render.effects ?? {}), background: { mode: 'override', value: { pick: 'single', options: [{ kind: 'color', color: '#224488' }] } } } },
  arrangement: { ...base.arrangement, texts: [script, title] }
}
await window.api.setSettings({ ...settings, outputDir: OUT })
const id = await window.api.addRenderJob(p, [], { scope: 'range', range: { start: 0, end: p.arrangement.duration }, name: 't13-parts', collision: 'replace', split: { mode: 'equal', count: 2, over: 'all' } })
let job = null
for (let i = 0; i < 600; i++) {
  await wait(500)
  job = (await window.api.jobs.list()).find((j) => j.id === id)
  if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
}
await window.api.setSettings({ ...settings })
return {
  duration: p.arrangement.duration,
  fps: p.render.fps,
  resolution: p.render.resolution,
  status: job?.status,
  error: job?.error ?? null,
  outputs: job?.outputs ?? [],
  estimate: job?.estimate ? JSON.stringify(job.estimate).slice(0, 300) : null,
  pass: job?.status === 'done' && (job?.outputs ?? []).length === 2
}
