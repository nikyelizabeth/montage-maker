// F8: Arrange > Resize / move (panel 3), drag its bottom-right handle with pointer events: live size readout, custom layout, Esc takes it back.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const open = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.trim().startsWith('Resize'))
open?.click()
await wait(600)
const layer = document.querySelector('.layout-edit-layer')
const handle = layer?.querySelector('.layout-handle.br')
const box = handle?.getBoundingClientRect()
const before = JSON.stringify(sc().layout).slice(0, 40)
const out = { layer: !!layer, handle: !!handle, before }
if (box) {
  const x0 = box.left + box.width / 2, y0 = box.top + box.height / 2
  const ev = (type, x, y) => (handle.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y })))
  ev('pointerdown', x0, y0); await wait(80)
  ev('pointermove', x0 - 30, y0 - 20); await wait(80)
  ev('pointermove', x0 - 60, y0 - 40); await wait(200)
  out.readout = layer.querySelector('.layout-size')?.textContent ?? null
  window.__shot = true
}
return out
