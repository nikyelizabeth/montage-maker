// V2 probe: security log (does it list index-worker-start?) and similar() timing.
const out = {}
try { const r = await window.api.security.log(''); out.log = r.ok ? r.entries.slice(-15) : r } catch (e) { out.log = 'ERR ' + e.message }
const t0 = performance.now()
out.sim = await window.api.library.similar('sunset').catch((e) => 'ERR ' + e.message)
out.ms = Math.round(performance.now() - t0)
return out
