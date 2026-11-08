const out = {}
out.sec = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
out.profile = await window.api.profile.get().then((p) => p.displayName)
const list = await window.api.profiles.list()
out.rows = list.rows.map((r) => ({ n: r.displayName, admin: r.isAdmin }))
out.setPin = await window.api.security.setPrimary('', 'pin', '2468')
out.sec2 = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
// Sam (not admin) must not be able to create or administer
out.createAsNonAdmin = await window.api.profiles.create({ displayName: 'X' }, '2468')
out.removeNick = await window.api.profiles.remove(list.rows.find((r) => r.displayName === 'Nick')?.id ?? 'x', 'Nick', '2468')
out.libSnapshot = await window.api.library.snapshot().then((s) => ({ folders: (s.folders ?? []).map((f) => f.name), items: (s.items ?? []).length }))
return out
