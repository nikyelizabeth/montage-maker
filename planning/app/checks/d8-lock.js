const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const lib = window.api.library
await lib.protectUnlock('test-pass-1234', null).catch(() => {})
let snap = await lib.snapshot()
const prot = snap.folders.find((f) => f.name === 'Secret').id
const domain = snap.assets.find((a) => a.domain)?.domain
out.domain = domain
const b = await window.api.browser.get()
const id = b.state.tabs[0].id
await window.api.browser.do('go', { id, text: 'http://127.0.0.1:8098/' })
await sleep(2500)
await window.api.browser.do('mediaOpen', { open: true })
await window.api.browser.do('mediaScan', { id })
await sleep(1500)
const list = (await window.api.browser.do('mediaList', { id })).items
const pick = list.filter((m) => /slow/.test(m.url)).map((m) => m.id)
out.pick = pick.length
out.start = await window.api.browser.do('mediaPick', { id, ids: pick, mode: 'download', options: { keepFile: false, library: { folderId: prot, keepFile: false } } })
await sleep(3000)
const xj = async () => (await window.api.jobs.list()).filter((x) => x.type === 'extract').slice(-1).map((x) => ({ status: x.status, err: x.error, lock: x.lockPaused, bytes: x.extract.bytes, items: x.extract.items.map((i) => [i.status, i.bytes]) }))[0]
out.beforeLock = await xj()
await lib.protectLock([domain])
await sleep(1500)
out.afterLock = await xj()
await window.api.jobs.resume((await window.api.jobs.list()).filter((x) => x.type === 'extract').slice(-1)[0].id)
await sleep(500)
out.resumeLocked = await xj()
out.unlock = await lib.protectUnlock('test-pass-1234', null)
await sleep(500)
await window.api.jobs.resume((await window.api.jobs.list()).filter((x) => x.type === 'extract').slice(-1)[0].id)
for (let i = 0; i < 40; i++) { await sleep(500); const j = await xj(); if (j.status === 'done' || j.status === 'failed') break }
await sleep(1500)
out.final = await xj()
snap = await lib.snapshot()
out.assets = snap.assets.filter((a) => /slow/i.test(a.originalName)).map((a) => [a.originalName, a.origin, !!a.domain, a.prep, a.source?.title])
return out
