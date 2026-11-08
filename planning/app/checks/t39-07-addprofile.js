const out = {}
const snap = await window.api.library.snapshot()
out.foldersAfterUnlock = (snap.folders ?? []).map((f) => f.name)
out.create = await window.api.profiles.create({ displayName: 'Sam', username: 'sam' }, '9999')
out.createWrongAuth = out.create.ok === false ? 'refused: ' + out.create.error : 'accepted with wrong PIN'
out.create2 = await window.api.profiles.create({ displayName: 'Sam', username: 'sam' }, '4821')
const list = await window.api.profiles.list()
out.rows = list.rows.map((r) => ({ n: r.displayName, admin: r.isAdmin }))
return out
