// V2: start the app's own download of the search model and wait for it (up to ~6 min).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const st0 = await window.api.models.status()
out.before = st0.models.map((m) => ({ id: m.id, role: m.role, state: m.state, size: m.size }))
const m = st0.models.find((x) => x.role === 'search' || /clip/.test(x.id)) ?? st0.models[0]
out.model = m?.id
if (m && m.state !== 'installed') {
  try { out.start = await window.api.models.download(m.id) } catch (e) { out.start = 'ERR ' + e.message }
}
for (let i = 0; i < 70; i++) {
  await wait(5000)
  const s = await window.api.models.status()
  const cur = s.models.find((x) => x.id === m.id)
  out.state = cur?.state
  out.progress = cur?.progress ?? null
  if (cur?.state === 'installed' || cur?.state === 'error' || cur?.state === 'unpinned') break
}
out.after = (await window.api.models.status()).models.map((x) => ({ id: x.id, state: x.state }))
return out
