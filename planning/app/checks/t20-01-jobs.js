// The existing jobs in the test data and the output folder.
const s = await window.api.getSettings()
const jobs = await window.api.jobs.list()
return {
  outputDir: s?.outputDir,
  byStatus: jobs.reduce((m, j) => ((m[j.status] = (m[j.status] ?? 0) + 1), m), {}),
  last: jobs.slice(-4).map((j) => ({ id: j.id, t: j.title, st: j.status, out: j.outputs, dest: j.destRoot, lib: !!j.library }))
}
