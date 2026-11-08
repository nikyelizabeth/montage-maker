// V2: wait up to ~4 min for the embedding phase, polling search for 'sunset'.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = { polls: [] }
for (let i = 0; i < 24; i++) {
  await wait(10000)
  const r = await window.api.library.similar('sunset').catch((e) => 'ERR ' + e.message)
  out.polls.push(Array.isArray(r) ? r.length : r)
  if (Array.isArray(r) && r.length) { out.top = r; break }
}
return out
