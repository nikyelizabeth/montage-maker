// T40 step 3: after migration, admin profile: library, protected folder, prep reuse, search terms, recents, both projects.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
out.sec = await window.api.security.get().then((s) => ({ mode: s.mode, locked: s.locked }))
out.profile = await window.api.profile.get().then((p) => p.displayName)
let snap = await window.api.library.snapshot()
out.before = { assets: snap.assets.length, locked: snap.locked, folders: snap.folders.map((f) => f.name), prep: snap.assets.reduce((a, x) => ((a[x.prep] = (a[x.prep] ?? 0) + 1), a), {}) }
out.libUnlockWrong = await window.api.library.protectUnlock('nope', null)
out.libUnlock = await window.api.library.protectUnlock('LibPass-1', null)
await wait(2500)
snap = await window.api.library.snapshot()
const folder = snap.folders.find((f) => f.name === 'Secret folder')
out.after = {
  assets: snap.assets.length, locked: snap.locked, inFolder: snap.assets.filter((a) => a.folderId === folder?.id).length,
  names: snap.assets.filter((a) => a.folderId === folder?.id).map((a) => a.originalName),
  byPrep: snap.assets.reduce((a, x) => ((a[x.prep] = (a[x.prep] ?? 0) + 1), a), {}),
  analysed: snap.assets.filter((a) => a.analysed).length, withTerms: snap.assets.filter((a) => a.terms).length,
  steps: snap.assets.reduce((a, x) => { for (const s of x.prepared?.steps ?? []) a[s] = (a[s] ?? 0) + 1; return a }, {}),
  stored: snap.stored, ids: snap.assets.map((a) => a.id).sort().slice(0, 3), prepState: snap.prep
}
out.terms = snap.assets.filter((a) => a.terms).slice(0, 3).map((a) => [a.originalName, a.terms.slice(0, 40)])
const s = await window.api.getSettings()
out.recent = s.ui.recent
out.opens = {}
for (const f of s.ui.recent) {
  const r = await window.api.openRecent(f)
  if (!r || r.error || r.locked) { out.opens[f.split('\\').pop()] = { error: r?.error ?? 'locked/none', gone: r?.gone }; continue }
  const media = r.project.media
  const missing = await window.api.findMissing(media.map((m) => m.path))
  out.opens[f.split('\\').pop()] = { media: media.length, missing: missing.length, withAsset: media.filter((m) => m.assetId).length, scenes: r.project.arrangement.scenes.length }
}
return out
