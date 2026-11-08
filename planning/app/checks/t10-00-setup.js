// Helpers on window.__t10 for the other t10 checks (pointer/keys from t6), pauses at 2 s.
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
  canvas: () => document.querySelector('.preview-canvas'),
  layer: () => document.querySelector('.framing-layer'),
  bar: () => document.querySelector('.framing-bar')?.textContent ?? null,
  barBtn: (t) => [...document.querySelectorAll('.framing-bar button')].find((b) => b.textContent.trim().startsWith(t)),
  card: () => document.querySelector('.panel-card'),
  cardBtn: (t) => [...document.querySelectorAll('.panel-card button')].find((b) => b.textContent.trim().startsWith(t)),
  badge: () => [...document.querySelectorAll('.preview-badge')].map((b) => b.textContent),
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  ptr: (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o })),
  clickPic: async (fx, fy, o = {}) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); H.ptr(el, 'pointerdown', p.x, p.y, o); H.ptr(el, 'pointerup', p.x, p.y, o); await wait(200) },
  dbl: async (fx, fy) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); for (let i = 0; i < 2; i++) { H.ptr(el, 'pointerdown', p.x, p.y); H.ptr(el, 'pointerup', p.x, p.y) } el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y })); await wait(300) },
  drag: async (a, b, o = {}, steps = 8, release = true) => {
    const p = H.at(a[0], a[1]); const q = H.at(b[0], b[1])
    const el = document.elementFromPoint(p.x, p.y)
    H.ptr(el, 'pointerdown', p.x, p.y, o)
    for (let i = 1; i <= steps; i++) { H.ptr(el, 'pointermove', p.x + ((q.x - p.x) * i) / steps, p.y + ((q.y - p.y) * i) / steps, o); await wait(16) }
    if (release) H.ptr(el, 'pointerup', q.x, q.y, { ...o, buttons: 0 })
    await wait(200)
    return el
  },
  wheel: async (fx, fy, deltaY) => { const p = H.at(fx, fy); H.layer().dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, clientX: p.x, clientY: p.y, deltaY })); await wait(150) },
  key: (el, key, o = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key, code: o.code ?? key, bubbles: true, cancelable: true, ...o })),
  /** The clip shown in panel 0 of scene 0 at time t (stored arrangement). */
  clip0: (t = 2) => { const s = proj().arrangement.scenes[0]; const l = s.panels[0]; return l.clips.find((c) => c.start <= t + l.offset && c.start + c.duration > t + l.offset) },
  grab: (b) => { const c = H.canvas(); const g = c.getContext('2d'); return g.getImageData(Math.floor(b.x * c.width), Math.floor(b.y * c.height), Math.max(1, Math.floor(b.w * c.width)), Math.max(1, Math.floor(b.h * c.height))).data },
  diff: (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > 24 || Math.abs(a[i + 1] - b[i + 1]) > 24 || Math.abs(a[i + 2] - b[i + 2]) > 24) n++; return +(n / (a.length / 4)).toFixed(3) },
  seek: async (t) => { eng().pause(); eng().seek(t); await wait(500) }
}
window.__t10 = H
// A crop left on panel 1's clip at 3 s by an earlier run is removed through framing's Reset.
await H.seek(3)
let cleaned = false
if (H.clip0(H.eng().now()).crop) {
  await H.dbl(0.025, 0.45)
  H.barBtn('Reset framing')?.click()
  await wait(200)
  H.barBtn('Done')?.click()
  await wait(200)
  cleaned = !H.clip0(H.eng().now()).crop
}
await H.seek(2)
const p = proj()
const s = p.arrangement.scenes[0]
return {
  resolution: p.render.resolution, fps: p.render.fps, layout: p.render.layout, fit: p.render.fitMode, panelFit: p.panels.map((x) => x.fit ?? null),
  scenes: p.arrangement.scenes.length, cells: s.layout, panels0: s.panels.length,
  media: p.media.map((m) => ({ id: m.id, kind: m.kind, w: m.width, h: m.height })), clip0: H.clip0(),
  layers: (p.arrangement.layers ?? []).length, texts: (p.arrangement.texts ?? []).length, undo: H.undoLabel(), cleaned
}
