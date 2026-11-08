// Installs helpers on window.__t6 for the other t6 checks, pauses at 2 s, clears any leftover texts.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const proj = () => eng().project
const H = {
  wait,
  eng,
  proj,
  texts: () => (proj().arrangement.texts ?? []).map((t) => ({ id: t.id, name: t.name, target: t.target, x: +t.x.toFixed(5), y: +t.y.toFixed(5), w: +t.w.toFixed(5), h: +t.h.toFixed(5), words: t.blocks.map((b) => b.text).join('|'), locked: !!t.locked, start: t.start, span: t.span, fadeIn: t.fadeIn })),
  undoBtn: () => document.querySelector('button[title^="Undo"]'),
  undoLabel: () => { const b = document.querySelector('button[title^="Undo"]'); return b && !b.disabled ? b.title : null },
  undo: async () => { document.querySelector('button[title^="Undo"]').click(); await wait(250) },
  root: () => document.querySelector('.layer-handles'),
  canvas: () => document.querySelector('.preview-canvas'),
  area: () => document.querySelector('textarea.text-inplace'),
  box: () => document.querySelector('.layer-box.text-box'),
  card: () => document.querySelector('.panel-card'),
  cardBtn: (t) => [...document.querySelectorAll('.panel-card button')].find((b) => b.textContent.trim().startsWith(t)),
  time: () => eng().getState().time,
  /** Client point of fraction (fx, fy) of the picture. */
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  ptr: (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o })),
  /** A click on the picture at fraction (fx, fy) (pointerdown on the handles root, as a user would). */
  clickPic: async (fx, fy, o = {}) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); H.ptr(el, 'pointerdown', p.x, p.y, o); H.ptr(el, 'pointerup', p.x, p.y, o); await wait(200) },
  /** A drag from (a) to (b) fractions, starting on whatever is under (a); steps pointermoves. */
  drag: async (a, b, o = {}, steps = 8, release = true) => {
    const p = H.at(a[0], a[1]); const q = H.at(b[0], b[1])
    const el = document.elementFromPoint(p.x, p.y)
    H.ptr(el, 'pointerdown', p.x, p.y, o)
    for (let i = 1; i <= steps; i++) { H.ptr(el, 'pointermove', p.x + ((q.x - p.x) * i) / steps, p.y + ((q.y - p.y) * i) / steps, o); await wait(16) }
    if (release) H.ptr(el, 'pointerup', q.x, q.y, { ...o, buttons: 0 })
    await wait(150)
    return el
  },
  key: (el, key, o = {}) => { const code = o.code ?? (key.length === 1 ? (/[a-z]/i.test(key) ? 'Key' + key.toUpperCase() : key === ' ' ? 'Space' : '') : key); return el.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, cancelable: true, ...o })) },
  type: (ta, value) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, value); ta.dispatchEvent(new Event('input', { bubbles: true })) },
  /** Pixel spread (max-min luma) inside fraction box b of the canvas: > ~40 means something is drawn on a flat photo. */
  spread: (b) => {
    const c = H.canvas(); const g = c.getContext('2d')
    const x = Math.floor(b.x * c.width), y = Math.floor(b.y * c.height), w = Math.max(1, Math.floor(b.w * c.width)), h = Math.max(1, Math.floor(b.h * c.height))
    const d = g.getImageData(x, y, w, h).data
    let lo = 255, hi = 0
    for (let i = 0; i < d.length; i += 4) { const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; if (l < lo) lo = l; if (l > hi) hi = l }
    return Math.round(hi - lo)
  },
  /** Canvas pixels inside fraction box b. */
  grab: (b) => {
    const c = H.canvas(); const g = c.getContext('2d')
    return g.getImageData(Math.floor(b.x * c.width), Math.floor(b.y * c.height), Math.max(1, Math.floor(b.w * c.width)), Math.max(1, Math.floor(b.h * c.height))).data
  },
  /** Share of pixels (0..1) that differ by more than 24 in any channel between two grabs of the same box. */
  diff: (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 24 || Math.abs(a[i + 1] - b[i + 1]) > 24 || Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return +(n / (a.length / 4)).toFixed(3) },
  /** The selected text's on-screen box as fractions of the picture. */
  selBox: () => { const b = H.box(); if (!b) return null; const r = H.root().getBoundingClientRect(); const q = b.getBoundingClientRect(); return { x: (q.left - r.left) / r.width, y: (q.top - r.top) / r.height, w: q.width / r.width, h: q.height / r.height } },
  seek: async (t) => { eng().pause(); eng().seek(t); await wait(400) }
}
window.__t6 = H
const ts = proj().arrangement.texts ?? []
await H.seek(2)
const p = proj()
return {
  resolution: p.render.resolution, fps: p.render.fps, layout: p.render.layout, duration: p.arrangement.duration,
  scenes: p.arrangement.scenes.length, panels0: p.arrangement.scenes[0]?.panels.length, textsBefore: ts.length,
  time: H.time(), playing: eng().getState().playing, canvas: [H.canvas().width, H.canvas().height], undo: H.undoLabel(),
  spreadMid: H.spread({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 })
}
