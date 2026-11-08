// V2: apply and undo a folder suggestion. Folder "Nature" gets 3 nature scenes; 3 fresh copies (unfiled) should be suggested into it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\scenes\\'
const out = {}
let snap = await window.api.library.snapshot()
const nameOf = (id) => snap.assets.find((a) => a.id === id)?.originalName ?? id
const created = await window.api.library.op({ op: 'createFolder', name: 'Nature', parent: null })
out.created = created
const fid = created.created
const orig = ['beach-day.jpg', 'pine-forest.jpg', 'snowy-mountains.jpg'].map((n) => snap.assets.find((a) => a.originalName === n && !a.folderId)?.id).filter(Boolean)
out.moveOrig = await window.api.library.op({ op: 'moveAssets', ids: orig, folderId: fid })
out.imp = await window.api.library.import(['beach-day.jpg', 'pine-forest.jpg', 'snowy-mountains.jpg'].map((f) => base + f), 'copy', null, false, 'keep')
let sug
for (let i = 0; i < 24; i++) {
  await wait(5000)
  sug = await window.api.library.suggestList()
  if (sug.folders.some((f) => f.folderId === fid && f.ids.length >= 3)) break
}
snap = await window.api.library.snapshot()
out.suggested = sug.folders.map((f) => ({ folder: f.folderName, items: f.ids.map(nameOf) }))
const protectedIds = new Set(snap.assets.filter((a) => a.folderId && a.folderId !== fid).map((a) => a.id))
out.titles = sug.titles.length
const row = sug.folders.find((f) => f.folderId === fid)
if (row) {
  const before = snap.assets.filter((a) => a.folderId === fid).length
  out.accept = await window.api.library.suggestAccept({ moves: [{ folderId: fid, ids: row.ids }], titles: [] })
  await wait(800)
  snap = await window.api.library.snapshot()
  out.folderBefore = before
  out.folderAfterAccept = snap.assets.filter((a) => a.folderId === fid).length
  out.undo = await window.api.library.suggestUndo()
  await wait(800)
  snap = await window.api.library.snapshot()
  out.folderAfterUndo = snap.assets.filter((a) => a.folderId === fid).length
}
return out
