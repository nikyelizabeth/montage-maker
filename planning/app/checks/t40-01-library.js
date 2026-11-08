// T40 step 1a: legacy run. Library + protected folder, import test media (plain + protected), scan clips into the project.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const root = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const out = {}
out.libCreate = await window.api.library.create().then((s) => !!s)
out.protect = await window.api.library.protectSetup('LibPass-1', false).then((r) => !!r)
const folderId = await window.api.library.newProtectedFolder('Secret folder', null)
out.folderId = folderId
// Plain Library: videos copied, images referenced. Protected folder: 4 videos copied (encrypted).
out.impVideos = await window.api.library.import([root + 'videos'], 'copy', null, false, 'skip')
out.impImages = await window.api.library.import([root + 'images'], 'reference', null, false, 'skip')
await wait(1500)
const snap = await window.api.library.snapshot()
out.items = (snap.items ?? snap.assets ?? []).length
out.keys = Object.keys(snap)
return out
