const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const res = { samples: [] }
res.unlock = await window.api.security.unlock('primary', '4821')
await wait(2000)
for (const t of [0, 8000, 8000]) {
  await wait(t)
  try { res.samples.push(await window.api.library.indexStatus()) } catch (e) { res.samples.push('ERR ' + e.message) }
}
return res
