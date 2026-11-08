const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(l))
const exact = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === l)
exact('Montage')?.click(); await wait(800)
find('Advanced')?.click(); await wait(1200)
const e = window.__mmPreview
const out = { n0: e.project.arrangement.scenes.length }
for (const t of [0.5, 1.0, 1.5]) {
  e.pause(); e.seek(t); await wait(500)
  const b = exact('Split'); out['split' + t] = b ? (b.disabled ? 'disabled' : 'ok') : 'none'
  b?.click(); await wait(600)
}
const sc = window.__mmPreview.project.arrangement.scenes
out.scenes = sc.map((s) => ({ id: s.id, start: s.start, end: s.end, panels: s.panels.length, clips: s.panels.reduce((n, q) => n + (q.clips?.length ?? 0), 0) }))
return out
