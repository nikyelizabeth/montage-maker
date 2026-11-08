// V2: wait until the protected items are analysed and embedded (search for 'dog' includes them), up to ~3 min.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = { polls: [] }
for (let i = 0; i < 18; i++) {
  await wait(10000)
  const st = await window.api.library.indexStatus()
  const r = await window.api.library.similar('dog')
  out.polls.push({ done: st.done, waiting: st.waiting, hits: r.length })
  if (st.waiting === 0 && r.length >= 12) break
}
return out
