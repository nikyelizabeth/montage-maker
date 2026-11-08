// B4: exports the two mixed variants (contain and cover clips joined by a dissolve / a radial wipe over a
// video background with show-through) through the real job queue into %TEMP%\mm-c\t16-4\out.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const K = window.__t164
if (!K) return { pass: false, why: 'run t16-4-common.js first' }
const settings = await window.api.getSettings()
const base = await K.openBase()
if (!base) return { pass: false, why: 'open failed' }
await window.api.setSettings({ ...(await window.api.getSettings()), outputDir: K.T + 't16-4\\out' })
const results = {}
for (const name of ['mix-dissolve', 'mix-wipe']) {
  const p = K.variant(base, K.VARIANTS[name])
  const id = await window.api.addRenderJob(p, [], { scope: 'all', name: `t16-4-${name}`, collision: 'replace' })
  let job = null
  for (let i = 0; i < 600; i++) {
    await wait(500)
    job = (await window.api.jobs.list()).find((j) => j.id === id)
    if (job && ['done', 'failed', 'cancelled'].includes(job.status)) break
  }
  results[name] = { status: job?.status, error: job?.error ?? null, outputs: job?.outputs ?? [] }
}
await window.api.setSettings({ ...settings })
results.pass = ['mix-dissolve', 'mix-wipe'].every((n) => results[n].status === 'done')
return results
