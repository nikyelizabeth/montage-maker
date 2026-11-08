const out = {}
const list = await window.api.profiles.list()
out.rows = list.rows.map((r) => r.displayName)
out.lib = await window.api.library.snapshot().then((s) => (s ? (s.folders ?? []).map((f) => f.name) : null))
const sam = list.rows.find((r) => r.displayName === 'Sam')
out.grantWrong = await window.api.profiles.setAdmin(sam.id, true, '0000')
out.grant = await window.api.profiles.setAdmin(sam.id, true, '4821')
out.revoke = await window.api.profiles.setAdmin(sam.id, false, '4821')
out.removeWrongName = await window.api.profiles.remove(sam.id, 'Nope', '4821')
out.removeWrongAuth = await window.api.profiles.remove(sam.id, 'Sam', '0000')
return out
