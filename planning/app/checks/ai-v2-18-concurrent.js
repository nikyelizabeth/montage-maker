// V2: after a restart, search repeatedly while the embedding phase restarts the worker (the race that used to end the run), then wait for it to catch up.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = { polls: [] }
const snap = await window.api.library.snapshot()
out.assets = snap.assets.length
for (let i = 0; i < 30; i++) {
  const r = await window.api.library.similar(['sunset', 'dog', 'forest', 'city'][i % 4]).catch((e) => 'ERR ' + e.message)
  out.polls.push(Array.isArray(r) ? r.length : r)
  await wait(1500)
}
// Count items that carry vectors: every item should answer a broad query within the band; instead ask the folder suggestions (needs vectors) as a proxy.
const sug = await window.api.library.suggestList()
out.suggestedItems = sug.folders.reduce((n, f) => n + f.ids.length, 0)
out.titles = sug.titles.length
return out
