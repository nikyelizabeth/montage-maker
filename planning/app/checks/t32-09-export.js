const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const p = JSON.parse(JSON.stringify(window.__mmPreview.project))
const op = p.arrangement.scenes[0].panels[0].opacity
const id = await window.api.addRenderJob(p, [], { scope: 'range', range: { start: 0.5, end: 2.5 }, name: 't32-half', collision: 'replace' })
let job = null
for (let i = 0; i < 300; i++) {
  await wait(500)
  job = (await window.api.jobs.list()).find((j) => j.id === id)
  if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
}
return { op, status: job?.status, error: job?.error ?? null, outputs: job?.outputs ?? [] }
