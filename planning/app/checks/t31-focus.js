const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (s) => document.querySelector(s)
const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, r: b.right, b: b.bottom, w: Math.round(b.width), h: Math.round(b.height) } }
const snap = () => { const v = r(q('.preview-view')), s = r(q('.preview-stage')); return { rd: q('.zoom-readout').textContent, view: [v.w, v.h], stage: [s.w, s.h], inside: s.x >= v.x - 1 && s.y >= v.y - 1 && s.r <= v.r + 1 && s.b <= v.b + 1, transportInWin: r(q('.transport')).b <= innerHeight + 1, viewInWin: v.b <= innerHeight + 1 } }
const res = {}
q('[aria-label="Zoom out"]').click(); q('.zoom-readout').click(); await sleep(400)
res.normal = snap()
q('[aria-label="Focus preview"]').click(); await sleep(700)
res.focus = snap(); res.focusClass = q('.preview').classList.contains('focus')
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await sleep(600)
res.afterEsc = { focus: q('.preview').classList.contains('focus'), ...snap() }
const fs = document.querySelector('[aria-label*="ull"]')
res.fsBtn = fs && fs.getAttribute('aria-label')
return res
