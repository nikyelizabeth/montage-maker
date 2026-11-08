const out = {}
out.sec = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
const list = await window.api.profiles.list()
out.manager = { rows: list.rows.length, hidden: list.hidden }
out.privacy = await window.api.profiles.privacyGet().then((p) => JSON.stringify(p).slice(0, 300))
out.lib = await window.api.library.snapshot().then((s) => (s.folders ?? []).map((f) => f.name))
out.text = document.body.innerText.slice(0, 200)
return out
