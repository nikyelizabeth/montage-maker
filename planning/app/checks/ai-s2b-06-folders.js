// S2b: folders Nature (beach/forest/mountains) and Words (dog/cat/car), then ask for suggestions (dumps the scores).
const snap = await window.api.library.snapshot()
const idOf = (n) => snap.assets.find((a) => a.originalName === n && !a.folderId)?.id
const out = {}
const mk = async (name, files) => {
  const c = await window.api.library.op({ op: 'createFolder', name, parent: null })
  const ids = files.map((f) => idOf(f + '.jpg')).filter(Boolean)
  await window.api.library.op({ op: 'moveAssets', ids, folderId: c.created })
  return ids.length
}
out.nature = await mk('Nature', ['beach-day', 'pine-forest', 'snowy-mountains'])
out.words = await mk('Words', ['text-dog', 'text-cat', 'text-car'])
await new Promise((r) => setTimeout(r, 1000))
const sug = await window.api.library.suggestList()
const names = {}
for (const a of snap.assets) names[a.id] = a.originalName
out.suggested = sug.folders.map((f) => ({ folder: f.folderName, items: f.ids.map((i) => names[i]) }))
return out
