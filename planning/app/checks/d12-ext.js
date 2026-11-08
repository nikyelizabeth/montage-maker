const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const snap = await window.api.browser.get(); const id = snap.state.tabs[0].id
await window.api.browser.do('prefs', { prefs: { extractNotice: true } })
await window.api.browser.do('go', { id, text: 'http://127.0.0.1:8124/' })
await sleep(3000)
await window.api.browser.do('mediaOpen', { open: true })
await window.api.browser.do('mediaScan', { id }); await sleep(1500)
const list = (await window.api.browser.do('mediaList', { id })).items
out.items = list.map((m) => [m.kind, m.url])
out.start = await window.api.browser.do('mediaPick', { id, ids: list.map(m=>m.id), mode: 'download', options: { keepFile: true, library: null } })
for (let i = 0; i < 40; i++) { await sleep(500); const j = (await window.api.jobs.list()).filter((x) => x.type === 'extract'); if (j.length && j.every((x) => !['running','queued'].includes(x.status))) break }
out.jobs = (await window.api.jobs.list()).filter((x) => x.type === 'extract').map((x) => ({ status: x.status, error: x.error, outputs: x.outputs }))
return out
