const H = window.__t32
const wait = H.wait
const rectsOf = () => { const s = H.eng().project.arrangement.scenes[0]; return { layout: s.layout.kind, rects: s.layout.rects?.map((r) => [r.x, r.y, r.w, r.h].map((v) => +v.toFixed(3))), panels: s.panels.map((x) => ({ i: x.index, o: x.opacity ?? null })) } }
const before = rectsOf()
const b = [...document.querySelectorAll('.panel-card button.danger')].find((x) => x.textContent.includes('Delete panel 4'))
b?.click()
await wait(1500)
return { clicked: !!b, before, after: rectsOf(), undoTitle: document.querySelector('button[title^="Undo"]')?.title }
