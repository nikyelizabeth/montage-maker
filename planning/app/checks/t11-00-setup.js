// Helpers on window.__t11 for the other t11 checks (pointer/keys as in t10); pauses at 2 s.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const proj = () => eng().project
const H = {
  wait,
  eng,
  proj,
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(300) },
  root: () => document.querySelector('.layer-handles'),
  layer: () => document.querySelector('.layout-edit-layer'),
  bar: () => document.querySelector('.layout-edit-bar')?.textContent ?? null,
  barBtn: (t) => [...document.querySelectorAll('.layout-edit-bar button')].find((b) => b.textContent.trim().startsWith(t)),
  card: () => document.querySelector('.panel-card'),
  cardBtn: (t) => [...document.querySelectorAll('.panel-card button')].find((b) => b.textContent.trim().startsWith(t)),
  badge: () => [...document.querySelectorAll('.preview-badge')].map((b) => b.textContent),
  boxes: () => document.querySelectorAll('.layout-box').length,
  handles: () => document.querySelectorAll('.layout-handle').length,
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  ptr: (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o })),
  clickPic: async (fx, fy, o = {}) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); H.ptr(el, 'pointerdown', p.x, p.y, o); H.ptr(el, 'pointerup', p.x, p.y, o); await wait(250) },
  /** Pointer drag from a to b (fractions of the picture); `from` overrides the element pressed. */
  drag: async (a, b, o = {}, steps = 8, release = true, from = null) => {
    const p = H.at(a[0], a[1]); const q = H.at(b[0], b[1])
    const el = from ?? document.elementFromPoint(p.x, p.y)
    const px = from ? from.getBoundingClientRect().left + 5 : p.x
    const py = from ? from.getBoundingClientRect().top + 5 : p.y
    H.ptr(el, 'pointerdown', px, py, o)
    for (let i = 1; i <= steps; i++) { H.ptr(el, 'pointermove', px + ((q.x - p.x) * i) / steps, py + ((q.y - p.y) * i) / steps, o); await wait(16) }
    if (release) H.ptr(el, 'pointerup', px + (q.x - p.x), py + (q.y - p.y), { ...o, buttons: 0 })
    await wait(250)
    return el
  },
  key: (el, key, o = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key, code: o.code ?? key, bubbles: true, cancelable: true, ...o })),
  /** Panel rectangles of scene `i` as output pixels (no gap). */
  rects: (i = 0) => {
    const p = proj(); const [W, Hh] = p.render.resolution.split('x').map(Number); const l = p.arrangement.scenes[i].layout
    if (l.kind !== 'custom') return l
    return l.rects.map((r) => [Math.round(r.x * W), Math.round(r.y * Hh), Math.round(r.w * W), Math.round(r.h * Hh)])
  },
  seek: async (t) => { eng().pause(); eng().seek(t); await wait(500) }
}
window.__t11 = H
// Start from the saved test project, not an earlier run's autosave.
const discard = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Discard and open'))
discard?.click()
if (discard) await wait(2500)
// Scene 2 left custom by an earlier run (autosave): Reset layout through the mode.
let cleaned = null
if (proj().arrangement.scenes.find((s) => s.id === 's2')?.layout.base) {
  await H.seek(6)
  await H.clickPic(0.75, 0.75)
  H.cardBtn('Edit layout here')?.click()
  await wait(300)
  H.barBtn('Reset layout')?.click()
  await wait(200)
  H.barBtn('Done')?.click()
  await wait(200)
  cleaned = proj().arrangement.scenes.find((s) => s.id === 's2').layout
}
await H.seek(2)
const p = proj()
return {
  resolution: p.render.resolution, layout: p.render.layout, template: p.render.template ?? null, auto: !!p.render.autoLayout?.enabled,
  scenes: p.arrangement.scenes.map((s) => ({ id: s.id, layout: s.layout.kind === 'custom' ? `custom(${s.layout.rects.length})${s.layout.base ? ' base' : ''}` : JSON.stringify(s.layout), panels: s.panels.length, card: !!s.card })),
  cleaned, edited: p.arrangement.edited, media: p.media.length, undo: H.undoLabel(), file: document.title
}
