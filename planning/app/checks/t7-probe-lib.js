// What the test Library holds (no names): counts of assets, those without a src (locked), locked areas, and the project media problems.
const s = await window.api.library.snapshot()
if (!s) return { snapshot: null }
return {
  assets: s.assets.length,
  kinds: s.assets.reduce((m, a) => ((m[a.kind] = (m[a.kind] ?? 0) + 1), m), {}),
  noSrc: s.assets.filter((a) => !a.src).length,
  protectedSrc: s.assets.filter((a) => a.src && a.src.startsWith('mmlib:')).length,
  lockedAreas: (s.locked ?? []).length,
  projectProtected: window.__mmPreview.project.media.filter((m) => m.path.startsWith('mmlib:')).length
}
