// T40: set the app lock PIN; record recents and a few terms for comparison after migration.
const out = {}
const s = await window.api.getSettings()
out.recent = s.ui.recent
out.pin = await window.api.security.setPrimary('', 'pin', '4821')
out.sec = await window.api.security.get().then((x) => ({ mode: x.mode, locked: x.locked }))
const snap = await window.api.library.snapshot()
out.terms = snap.assets.filter((a) => a.terms).slice(0, 6).map((a) => [a.originalName, a.terms.slice(0, 40)])
out.ids = snap.assets.map((a) => a.id).sort().slice(0, 3)
return out
