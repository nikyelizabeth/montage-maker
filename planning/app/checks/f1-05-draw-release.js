// F1: release the held drag: a 5th panel with that rectangle in this scene, selected with its card open; the mode ends.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
window.__f1.release()
await wait(900)
const p = eng.project
const s = p.arrangement.scenes[0]
const [W, H] = p.render.resolution.split('x').map(Number)
const rects = s.layout.kind === 'custom' ? s.layout.rects.map((r) => [Math.round(r.x * W), Math.round(r.y * H), Math.round(r.w * W), Math.round(r.h * H)]) : s.layout
const root = document.querySelector('.layer-handles')
return {
  layout: p.render.layout, panels: s.panels.length, kind: s.layout.kind, newRect: rects[4] ?? null, first: rects[0] ?? null,
  card: document.querySelector('.panel-card')?.innerText.slice(0, 90) ?? null,
  modeOff: !root.className.includes('adding'), note: [...document.querySelectorAll('.preview-badge')].map((b) => b.textContent),
  timelineRows: document.body.innerText.match(/Panels \(\d+\)/)?.[0] ?? null
}
