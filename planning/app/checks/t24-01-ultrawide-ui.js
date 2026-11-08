// T24: picks "Ultrawide 32:9 (5120×1440)" in Export settings (Advanced Mode) like a user; the preview stage
// becomes 32:9 and fits (letterboxed) inside its area; the layout editor opens on scene 1, a panel corner
// drag resizes it inside the 5120×1440 frame, Reset layout puts the built-in layout back (filling the frame).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const proj = () => eng().project
const setSelect = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
const sizeSelect = () => [...document.querySelectorAll('select[aria-label="Size"]')].find((s) => !s.closest('.modal'))
if (!sizeSelect()) {
  const head = [...document.querySelectorAll('button, summary, h2, h3')].find((b) => /^Export settings/.test(b.textContent.trim()))
  head?.click()
  await wait(400)
}
const sel = sizeSelect()
if (!sel) return { pass: false, why: 'no Size select in Export settings' }
const groups = [...sel.querySelectorAll('optgroup')].map((g) => `${g.label}: ${[...g.querySelectorAll('option')].map((o) => o.textContent).join(', ')}`)
const fpsSel = sel.closest('.settings')?.querySelector('select[title^="Frames per second"]')
const fpsOptions = fpsSel ? [...fpsSel.options].map((o) => Number(o.value)) : null
setSelect(sel, '5120x1440')
await wait(1500)
const res = proj().render.resolution
const stage = document.querySelector('.preview-stage').getBoundingClientRect()
const area = document.querySelector('.preview-stage').parentElement.getBoundingClientRect()
const ratio = stage.width / stage.height

// Layout editor on scene 1 (two panels).
const H = {
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  ptr: (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o })),
  clickPic: async (fx, fy) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); H.ptr(el, 'pointerdown', p.x, p.y); H.ptr(el, 'pointerup', p.x, p.y); await wait(250) },
  cardBtn: (t) => [...document.querySelectorAll('.panel-card button')].find((b) => b.textContent.trim().startsWith(t)),
  barBtn: (t) => [...document.querySelectorAll('.layout-edit-bar button')].find((b) => b.textContent.trim().startsWith(t))
}
eng().pause()
eng().seek(1)
await wait(600)
await H.clickPic(0.25, 0.5)
H.cardBtn('Edit layout here')?.click()
await wait(400)
const open = !!document.querySelector('.layout-edit-layer')
const boxes = document.querySelectorAll('.layout-box').length
const boxRects = [...document.querySelectorAll('.layout-box')].map((b) => { const r = b.getBoundingClientRect(); return [Math.round(r.left - stage.left), Math.round(r.width)] })
await H.clickPic(0.25, 0.5)
const br = document.querySelector('.layout-box.sel .layout-handle.br')
let rects = null
if (br) {
  const p = H.at(0.5, 1)
  const q = H.at(0.3, 0.7)
  const r0 = br.getBoundingClientRect()
  const px = r0.left + 5
  const py = r0.top + 5
  H.ptr(br, 'pointerdown', px, py)
  for (let i = 1; i <= 8; i++) { H.ptr(br, 'pointermove', px + ((q.x - p.x) * i) / 8, py + ((q.y - p.y) * i) / 8); await wait(16) }
  H.ptr(br, 'pointerup', px + (q.x - p.x), py + (q.y - p.y), { buttons: 0 })
  await wait(300)
  const l = proj().arrangement.scenes[0].layout
  rects = l.kind === 'custom' ? l.rects.map((r) => [Math.round(r.x * 5120), Math.round(r.y * 1440), Math.round(r.w * 5120), Math.round(r.h * 1440)]) : l
}
const shot = { bar: document.querySelector('.layout-edit-bar')?.textContent ?? null }
// Screenshot with the edited layout showing; Reset and Done happen in t24-02.
const out = { res, groups, fpsOptions, stage: [Math.round(stage.width), Math.round(stage.height)], area: [Math.round(area.width), Math.round(area.height)], ratio: Number(ratio.toFixed(3)), open, boxes, boxRects, rects, ...shot }
out.pass =
  res === '5120x1440' && Math.abs(ratio - 32 / 9) < 0.03 && stage.width <= area.width + 1 && stage.height <= area.height + 1 &&
  open && boxes === 2 && Array.isArray(rects) && rects[0][2] < 2560 && rects.every((r) => r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= 5120 && r[1] + r[3] <= 1440) &&
  groups.some((g) => /^Ultrawide: Ultrawide 32:9 \(5120×1440\)/.test(g))
return out
