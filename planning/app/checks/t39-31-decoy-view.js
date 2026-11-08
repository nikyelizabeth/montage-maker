const out = {}
out.lib = await window.api.library.snapshot().then((s) => (s ? (s.folders ?? []).map((f) => f.name) : null)).catch((e) => 'err: ' + e.message)
out.profiles = await window.api.profiles.list().then((l) => ({ rows: l.rows.length })).catch((e) => 'err: ' + e.message.slice(-40))
out.manage = await window.api.profiles.create({ displayName: 'Z' }, '1357').catch((e) => 'err: ' + e.message.slice(-60))
out.text = document.body.innerText.slice(0, 120)
return out
