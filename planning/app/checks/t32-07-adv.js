const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(l))
find('Advanced')?.click()
await wait(1200)
find('Storyboard')?.click()
await wait(800)
const p = window.__mmPreview.project
return {
  scenes: p.arrangement.scenes.map((s) => ({ id: s.id, panels: s.panels.length, clips: s.panels.reduce((n, q) => n + (q.clips?.length ?? 0), 0) })),
  media: p.media.map((m) => m.name),
  audio: p.audio?.map((m) => m.name),
  buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 70),
  sbo: document.querySelector('.sbo')?.getBoundingClientRect().height ?? null,
  pane: document.querySelector('.region.bottom')?.getBoundingClientRect().height ?? null
}
