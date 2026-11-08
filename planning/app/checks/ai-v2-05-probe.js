// V2 probe: what does each item say about its semantic state? Does similar() answer?
const snap = await window.api.library.snapshot()
const items = snap.assets ?? snap.items ?? Object.values(snap.index?.assets ?? {})
const out = { keys: Object.keys(snap).slice(0, 20), n: items.length }
out.sample = items.slice(0, 10).map((a) => ({ n: a.title || a.name || a.file, sem: a.analysis?.semantic ?? null, emb: a.embedding ?? a.analysis?.embedding ?? null }))
out.prep = snap.prep
out.sim = await window.api.library.similar('sunset').catch((e) => 'ERR ' + e.message)
return out
