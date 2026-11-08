// V2: set up protected folders (test-only password), make a protected folder, import 6 scene images into it (copy).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\scenes\\'
const out = {}
out.protect = await window.api.library.protectSetup('LibPass-1', false).then((r) => !!r).catch((e) => 'ERR ' + e.message)
const fid = await window.api.library.newProtectedFolder('Secret scenes', null)
out.folder = fid
const files = ['beach-day.jpg', 'pine-forest.jpg', 'snowy-mountains.jpg', 'night-city-skyline.jpg', 'text-dog.jpg', 'text-cat.jpg'].map((f) => base + f)
out.imp = await window.api.library.import(files, 'copy', fid, false, 'keep').catch((e) => 'ERR ' + e.message)
await wait(3000)
const snap = await window.api.library.snapshot()
out.inFolder = snap.assets.filter((a) => a.folderId === fid).length
out.locked = snap.locked
return out
