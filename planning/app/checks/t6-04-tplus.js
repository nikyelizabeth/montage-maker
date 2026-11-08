// T+ mode: click = default box centred on the point, drag = the drawn box, Esc leaves without adding.
const H = window.__t6
if (H.area()) { H.key(H.area(), 'Escape'); await H.wait(250) }
const tplus = () => document.querySelector('button[aria-label="Add text"]')
const on = () => tplus().getAttribute('aria-pressed') === 'true'
const out = {}
const n0 = H.texts().length
// 1. Click in a panel (scope "In the panel clicked").
tplus().click(); await H.wait(200)
out.modeOn = on()
await H.clickPic(0.25, 0.45)
await H.wait(300)
let t = H.proj().arrangement.texts.at(-1)
out.click = { added: H.texts().length - n0, target: t.target, modeOffAfter: !on(), editor: !!H.area() }
H.key(H.area(), 'Escape'); await H.wait(250)
const cb = H.selBox()
out.click.centre = cb && [+(cb.x + cb.w / 2).toFixed(3), +(cb.y + cb.h / 2).toFixed(3)]
out.click.ok = out.click.added === 1 && t.target === 'panel' && out.click.modeOffAfter && out.click.editor && Math.abs(cb.x + cb.w / 2 - 0.25) < 0.01 && Math.abs(cb.y + cb.h / 2 - 0.45) < 0.01
// 2. Drag a box over the whole picture.
tplus().click(); await H.wait(200)
const sel = document.querySelector('select[aria-label="Add text in"]')
Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(sel, 'frame')
sel.dispatchEvent(new Event('change', { bubbles: true }))
await H.wait(150)
const el = await H.drag([0.55, 0.25], [0.85, 0.45], {}, 8, false)
out.bandWhileDragging = !!document.querySelector('.draw-band')
H.ptr(el, 'pointerup', H.at(0.85, 0.45).x, H.at(0.85, 0.45).y, { buttons: 0 })
await H.wait(400)
t = H.texts().at(-1)
out.drag = { added: H.texts().length - n0, target: t.target, box: [t.x, t.y, t.w, t.h], modeOffAfter: !on(), editor: !!H.area() }
out.drag.ok = out.drag.added === 2 && t.target === 'frame' && Math.abs(t.x - 0.55) < 0.005 && Math.abs(t.y - 0.25) < 0.005 && Math.abs(t.w - 0.3) < 0.005 && Math.abs(t.h - 0.2) < 0.005 && out.drag.modeOffAfter && out.drag.editor && out.bandWhileDragging
H.key(H.area(), 'Escape'); await H.wait(250)
// 3. Esc leaves the mode without adding.
tplus().click(); await H.wait(200)
const wasOn = on()
H.key(H.root(), 'Escape'); await H.wait(200)
out.esc = { wasOn, offAfter: !on(), added: H.texts().length - n0 }
out.esc.ok = wasOn && out.esc.offAfter && out.esc.added === 2
out.pass = out.modeOn && out.click.ok && out.drag.ok && out.esc.ok
return out
