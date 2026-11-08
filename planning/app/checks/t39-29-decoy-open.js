const out = {}
out.state = await window.api.security.get().then((s) => ({ locked: s.locked, mode: s.mode }))
out.lib = await window.api.library.snapshot().then((s) => (s ? (s.folders ?? []).map((f) => f.name) : null))
const list = await window.api.profiles.list()
out.manager = { rows: list.rows.map((r) => r.displayName), hidden: list.hidden }
out.who = await window.api.profile.get().then((p) => p && p.displayName)
return out
