const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const lib = window.api.library
let snap = await lib.snapshot()
if (!snap.exists) snap = await lib.create()
const plain = (await lib.op({ op: 'createFolder', name: 'Plain', parent: null })).created
await lib.protectSetup('test-pass-1234', false)
const prot = await lib.newProtectedFolder('Secret', null)
out.folders = { plain, prot }
const b = await window.api.browser.get()
const id = b.state.tabs[0].id
await window.api.browser.do('prefs', { prefs: { extractNotice: true } })
await window.api.browser.do('go', { id, text: 'http://127.0.0.1:8099/?token=SECRET&u=me' })
await sleep(2500)
await window.api.browser.do('mediaOpen', { open: true })
await window.api.browser.do('mediaScan', { id })
await sleep(1500)
const list = (await window.api.browser.do('mediaList', { id })).items
const pick = list.filter((m) => /redir|index\.m3u8/.test(m.url)).map((m) => m.id)
const run = async (options, mode = 'download') => {
  out['start-' + JSON.stringify(options.library)] = await window.api.browser.do('mediaPick', { id, ids: pick, mode, options })
  for (let i = 0; i < 60; i++) {
    await sleep(500)
    const j = (await window.api.jobs.list()).filter((x) => x.type === 'extract')
    if (j.length && j.every((x) => x.status !== 'running' && x.status !== 'queued')) break
  }
  await sleep(1500)
}
await run({ keepFile: true, library: { folderId: plain, keepFile: true } })
await run({ keepFile: false, library: { folderId: prot, keepFile: false } })
await run({ keepFile: false, library: { folderId: prot, keepFile: false }, convert: 'mp4' }, 'convert')
await sleep(6000)
snap = await lib.snapshot()
out.assets = snap.assets.map((a) => ({ name: a.originalName, origin: a.origin, domain: a.domain, storage: a.storage.type + ':' + (a.storage.encrypted ?? ''), prep: a.prep, source: a.source, folder: a.folderId, thumb: !!a.prepared }))
out.jobs = (await window.api.jobs.list()).filter((x) => x.type === 'extract').map((x) => ({ status: x.status, error: x.error, dest: x.extract.destination }))
return out
