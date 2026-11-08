// F5b: drag the splitter above the Timeline up so the Timeline has room for the background layer rows.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const h = document.querySelector('.splitter.horizontal')
const r = h.getBoundingClientRect()
const ev = (type, y) => new PointerEvent(type, { bubbles: true, cancelable: true, clientX: r.left + 300, clientY: y, pointerId: 7, button: 0, buttons: type === 'pointerup' ? 0 : 1 })
const proto = Element.prototype
const orig = proto.setPointerCapture
proto.setPointerCapture = function () {}
h.dispatchEvent(ev('pointerdown', r.top + 3))
for (let y = r.top; y > r.top - 520; y -= 40) {
  h.dispatchEvent(ev('pointermove', y))
  document.dispatchEvent(ev('pointermove', y))
  window.dispatchEvent(ev('pointermove', y))
}
h.dispatchEvent(ev('pointerup', r.top - 520))
window.dispatchEvent(ev('pointerup', r.top - 520))
proto.setPointerCapture = orig
await wait(600)
return { before: r.top, after: document.querySelector('.splitter.horizontal').getBoundingClientRect().top }
