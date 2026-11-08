// Legacy (no profiles) data folder fixture made by the app itself: app lock PIN, encrypted Library with a protected folder, a project name.
const out = {}
out.before = await window.api.security.get().then((s) => s.mode)
out.setPin = await window.api.security.setPrimary('', 'pin', '4821')
out.libCreate = await window.api.library.create().then((s) => !!s)
out.protect = await window.api.library.protectSetup('LibPass-1', false).then((r) => !!r)
out.folder = await window.api.library.newProtectedFolder('Secret folder', null)
out.profile = await window.api.profile.set({ displayName: 'Nick' }).then((p) => p.displayName)
const snap = await window.api.library.snapshot()
out.folders = (snap.folders ?? []).map((f) => f.name)
out.after = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
return out
