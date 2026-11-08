const T = 'C:/Users/nickh/AppData/Local/Temp/mm-test-media/'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const undoBtn = () => [...document.querySelectorAll('button')].find((b) => /^Undo/i.test(b.getAttribute('title') || ''))
// undone earlier
await wait(10)
try { await window.api.library.protectSetup('test-pass-123', false) } catch (e) { out.setup = String(e).slice(0,80) }
let snap = await window.api.library.snapshot()
const nf = await window.api.library.newProtectedFolder('Private', null); out.nf = JSON.stringify(nf).slice(0,200); snap = await window.api.library.snapshot(); const folder = { id: nf }
out.folder = !!folder
await window.api.library.import([T + 'v3.mp4', T + 'v1.mp4', T + 'p2.jpg', T + 'p3.jpg'], 'copy', folder.id, false, 'keep')
// Lock right away, while analysis is likely running.
await wait(1500)
await window.api.library.protectLockAll()
await wait(2500)
snap = await window.api.library.snapshot()
out.lockedVisibleProtected = snap.assets.filter((a) => a.domain).length
out.lockedTermsLeak = snap.assets.filter((a) => a.domain && a.terms).length
out.prepWhenLocked = snap.prep
await window.api.library.protectUnlock('test-pass-123')
for (let i = 0; i < 90; i++) {
  snap = await window.api.library.snapshot()
  const prot = snap.assets.filter((a) => a.domain)
  if (prot.length >= 4 && prot.every((a) => a.analysed)) break
  await wait(1000)
}
out.protected = snap.assets.filter((a) => a.domain).map((a) => ({ n: a.originalName, analysed: a.analysed, terms: a.terms }))
out.root = snap.root
return out
