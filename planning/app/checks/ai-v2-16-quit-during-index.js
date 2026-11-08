// V2: start indexing a batch (images + videos copied into the plain Library), wait until the model phase is running, then close the window (quit).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const out = {}
out.imgs = await window.api.library.import([base + 'images'], 'copy', null, false, 'keep')
out.vids = await window.api.library.import([base + 'videos'], 'copy', null, false, 'keep')
for (let i = 0; i < 40; i++) {
  await wait(3000)
  const st = await window.api.library.indexStatus()
  out.status = st
  if (st.done >= 50) break
}
const snap = await window.api.library.snapshot()
out.assets = snap.assets.length
setTimeout(() => window.close(), 300)
return out
