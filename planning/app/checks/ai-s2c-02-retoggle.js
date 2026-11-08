// S2c: toggle Smart off and on again, then probe by meaning until results appear.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
await window.api.library.setSmart(false)
await wait(1500)
await window.api.library.setSmart(true)
for (let i = 0; i < 60; i++) {
  await wait(5000)
  out.status = await window.api.library.indexStatus()
  const r = await window.api.library.similar('sunset').catch((e) => 'ERR ' + e.message)
  out.probe = Array.isArray(r) ? r.length : r
  if (Array.isArray(r) && r.length > 0) break
}
const sug = await window.api.library.suggestList()
out.titles = sug.titles.length
out.suggested = sug.folders.length
return out
