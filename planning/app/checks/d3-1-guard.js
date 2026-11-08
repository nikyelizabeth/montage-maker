// D3.1: the editor's invokes still work through the guard; broadcasts reach it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
out.settings = (await window.api.getSettings().then((s) => (s ? 'object' : 'null'), (e) => 'ERR ' + e.message))
out.updates = (await window.api.updates.get().then((u) => (u ? 'object' : 'null'), (e) => 'ERR ' + e.message))
out.profile = (await window.api.profile.get().then((p) => (p ? 'object' : 'null'), (e) => 'ERR ' + e.message))
// A broadcast: the benchmark/perf listeners fire on hardware detection; the jobs list is pushed on change.
let got = 0
const off = window.api.jobs.onChanged?.(() => { got++ })
await wait(300)
off?.()
out.jobsListener = typeof off
out.page = location.pathname.split('/').slice(-3).join('/')
return out
