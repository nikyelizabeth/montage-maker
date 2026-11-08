// V2 probe: what do settings say about indexing; model status; similar() with a longer query.
const out = {}
const s = await window.api.getSettings()
out.indexing = s.indexing
out.indexProtected = s.indexProtected
out.models = (await window.api.models.status()).models.map((m) => ({ id: m.id, state: m.state }))
const t0 = performance.now()
out.sim = await window.api.library.similar('a sunset over the sea').catch((e) => 'ERR ' + e.message)
out.ms = Math.round(performance.now() - t0)
return out
