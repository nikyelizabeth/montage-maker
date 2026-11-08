const out = {}
out.wrong = await window.api.security.unlock('primary', '0000').then((r) => JSON.stringify(r).slice(0, 80))
out.unlock = await window.api.security.unlock('primary', '4821').then((r) => JSON.stringify(r).slice(0, 80))
await new Promise((r) => setTimeout(r, 1500))
out.state = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
out.profile = await window.api.profile.get().then((p) => p.displayName)
const snap = await window.api.library.snapshot()
out.folders = (snap.folders ?? []).map((f) => f.name)
out.libUnlockWrong = await window.api.library.protectUnlock('nope', null)
out.libUnlock = await window.api.library.protectUnlock('LibPass-1', null)
const list = await window.api.profiles.list()
out.profiles = { available: list.available, rows: list.rows.map((r) => ({ n: r.displayName, admin: r.isAdmin, me: r.isMe })), hasLock: list.hasLock }
out.signOutInfo = await window.api.profile.signOutInfo()
return out
