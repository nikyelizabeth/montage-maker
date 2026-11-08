const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
try {
;[...document.querySelectorAll('button,[role=tab]')].find((x) => x.textContent.trim() === 'Advanced')?.click()
await wait(1200)
const s = document.querySelector('.splitter.horizontal')
s.focus()
for (let i = 0; i < 4; i++) { s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true, cancelable: true })); await wait(150) }
await wait(500)
const cv = document.querySelector('canvas.tl-canvas').getBoundingClientRect()
out.cv = [Math.round(cv.y), Math.round(cv.height)]
// Find the Panel 1 row label y by scanning for the rename item
let rowY = null
for (let y = Math.round(cv.y) + 40; y < cv.y + cv.height; y += 8) {
  document.elementFromPoint(20, y).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: y, button: 2 }))
  await wait(120)
  const has = [...document.querySelectorAll('[role=menuitem]')].some((e) => e.textContent.startsWith('Remove panel 1'))
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(60)
  if (has) { rowY = y; break }
}
out.rowY = rowY
document.elementFromPoint(20, rowY).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: rowY, button: 2 }))
await wait(200)
;[...document.querySelectorAll('[role=menuitem]')].find((e) => e.textContent.startsWith('Rename panel'))?.click()
await wait(300)
const inp = document.querySelector('.title-prompt input')
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, 'Hero'); inp.dispatchEvent(new Event('input', { bubbles: true }))
inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(500)
out.names = window.__mmPreview ? null : null
// Click the left panel of the preview picture (panel 1) at 1 s
window.__mmPreview.pause(); window.__mmPreview.seek(1); await wait(500)
const root = document.querySelector('.layer-handles')
const r = root.getBoundingClientRect()
const x = r.left + r.width * 0.25, y = r.top + r.height * 0.5
const el = document.elementFromPoint(x, y)
const ev = (type) => new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y })
el.dispatchEvent(ev('pointerdown')); el.dispatchEvent(ev('pointerup')); await wait(500)
out.card = document.querySelector('.panel-card')?.innerText.slice(0, 160) ?? null
} catch (err) { out.err = String(err && err.stack || err).slice(0, 300) }
return out
