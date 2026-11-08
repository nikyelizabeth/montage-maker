// T40: wait (up to 90 s) until Library preparation is done; report prep states, search and index figures.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let snap
for (let i = 0; i < 45; i++) {
  snap = await window.api.library.snapshot()
  const pending = snap.assets.filter((a) => a.prep !== 'ready' && a.prep !== 'attention').length
  if (!pending) break
  await wait(2000)
}
const byPrep = snap.assets.reduce((a, x) => ((a[x.prep] = (a[x.prep] ?? 0) + 1), a), {})
return {
  assets: snap.assets.length, byPrep, analysed: snap.assets.filter((a) => a.analysed).length, withTerms: snap.assets.filter((a) => a.terms).length,
  prepared: snap.assets.filter((a) => a.prepared).length, steps: snap.assets.reduce((a, x) => { for (const s of x.prepared?.steps ?? []) a[s] = (a[s] ?? 0) + 1; return a }, {}),
  locked: snap.locked, stored: snap.stored, prepState: snap.prep, folders: snap.folders.map((f) => f.name)
}
