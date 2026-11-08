const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const lib = window.api.library
const out = {}
out.protect = await lib.protectSetup('LibPass-1', false).then((r) => !!r).catch((e) => 'ERR ' + e.message)
out.folder = await lib.newProtectedFolder('Secret', null).catch((e) => 'ERR ' + e.message)
await wait(1000)
const root = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
out.n = await lib.import([root + 'images\\photo01.png'], 'copy', out.folder, false, 'keep').catch((e) => 'ERR ' + e.message)
await wait(4000)
const snap = await lib.snapshot()
out.inFolder = snap.assets.filter((a) => a.folderId === out.folder).map((a) => ({ id: a.id, n: a.originalName ?? a.name, domain: a.domain, prep: a.prep }))
return out
