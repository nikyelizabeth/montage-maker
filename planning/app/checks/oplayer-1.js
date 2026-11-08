const T = 'C:/Users/nickh/AppData/Local/Temp/mm-test-media/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
let snap = await window.api.library.create()
out.root = snap.root
await window.api.library.import([T + 'v1.mp4', T + 'p1.jpg', T + 'v2.mp4'], 'copy', null, false, 'skip')
for (let i = 0; i < 90; i++) {
  snap = await window.api.library.snapshot()
  if (snap.assets.length >= 3 && snap.assets.every((a) => a.analysed)) break
  await wait(1000)
}
out.assets = snap.assets.map((a) => ({ n: a.originalName, prep: a.prep, analysed: a.analysed, terms: a.terms, hasAnalysisField: 'analysis' in a }))
out.prep = snap.prep
return out
