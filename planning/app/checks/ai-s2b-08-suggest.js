// S2b: ask for suggestions again (dumps scores) and list them by file name.
const snap = await window.api.library.snapshot()
const names = {}
for (const a of snap.assets) names[a.id] = a.originalName
const sug = await window.api.library.suggestList()
return { assets: snap.assets.length, folders: snap.folders?.map((f) => f.name), suggested: sug.folders.map((f) => ({ folder: f.folderName, items: f.ids.map((i) => names[i]) })), titles: sug.titles.length, status: await window.api.library.indexStatus() }
