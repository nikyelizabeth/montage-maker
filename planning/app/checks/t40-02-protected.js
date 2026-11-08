// T40 step 1b: put 3 videos + 2 images (copies) into the protected folder; report library state.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const root = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const snap0 = await window.api.library.snapshot()
const folder = snap0.folders.find((f) => f.name === 'Secret folder')
const files = ['videos\\clip02.mp4', 'videos\\clip03.mp4', 'videos\\clip04.mp4', 'images\\photo01.png', 'images\\photo02.png'].map((f) => root + f)
const n = await window.api.library.import(files, 'copy', folder.id, false, 'keep')
await wait(4000)
const snap = await window.api.library.snapshot()
return { n, folder: folder.id, assets: snap.assets.length, inFolder: snap.assets.filter((a) => a.folderId === folder.id).length, sample: snap.assets.slice(0, 2), prep: snap.prep }
