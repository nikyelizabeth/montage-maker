// S2c: switch Smart on through the API, wait for the embeddings of the imported items.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
try { out.set = await window.api.library.setSmart(true) } catch (e) { out.set = 'ERR ' + e.message }
out.models = (await window.api.models.status()).models.map((x) => [x.id, x.state])
for (let i = 0; i < 70; i++) {
  await wait(5000)
  out.status = await window.api.library.indexStatus()
  if (i > 1 && out.status.waiting === 0) { await wait(4000); out.status = await window.api.library.indexStatus(); if (out.status.waiting === 0) break }
}
const sug = await window.api.library.suggestList()
out.titles = sug.titles.length
out.suggested = sug.folders.length
return out
