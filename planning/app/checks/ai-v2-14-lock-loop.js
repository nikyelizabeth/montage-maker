// V2: add more items to the protected folder, then lock / unlock 6 times while the index is working. Record state each time.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
const out = { rounds: [] }
const snap0 = await window.api.library.snapshot()
const fid = snap0.folders.find((f) => f.name === 'Secret scenes')?.id
out.imgImport = await window.api.library.import([base + 'images'], 'copy', fid, false, 'keep').catch((e) => 'ERR ' + e.message)
out.sceneImport = await window.api.library.import([base + 'scenes'], 'copy', fid, false, 'keep').catch((e) => 'ERR ' + e.message)
const state = async (tag) => {
  const st = await window.api.library.indexStatus()
  const s = await window.api.library.snapshot().catch(() => null)
  const hits = await window.api.library.similar('dog').then((r) => r.length).catch((e) => 'ERR ' + e.message)
  return { tag, done: st.done, waiting: st.waiting, lockedAreas: s?.locked?.length ?? null, assets: s?.assets?.length ?? null, hits }
}
for (let i = 0; i < 6; i++) {
  await wait(1500)
  await window.api.library.protectLockAll()
  await wait(1200)
  const locked = await state('locked' + i)
  const ok = await window.api.library.protectUnlock('LibPass-1', null).catch((e) => 'ERR ' + e.message)
  await wait(1500)
  const open = await state('unlocked' + i)
  out.rounds.push({ locked, unlockOk: ok, open })
}
return out
