const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set
const q = (s) => document.querySelector(s)
setter.call(q('select[aria-label=Size]'), '1920x1080')
q('select[aria-label=Size]').dispatchEvent(new Event('change', { bubbles: true }))
await sleep(600)
const rd = () => q('.zoom-readout').textContent
const st = () => { const b = q('.preview-stage').getBoundingClientRect(); const v = q('.preview-view'); return { w: Math.round(b.width), h: Math.round(b.height), sl: v.scrollLeft, st: v.scrollTop, sw: v.scrollWidth, cw: v.clientWidth } }
const res = {}
res.start = rd()
const click = (label) => q(`[aria-label="${label}"]`).click()
click('Zoom 100%'); await sleep(300); res.btn100 = { rd: rd(), ...st() }
click('Zoom in'); await sleep(300); res.zoomIn = { rd: rd(), ...st() }
click('Zoom out'); await sleep(300); click('Zoom out'); await sleep(300); res.zoomOut2 = { rd: rd(), ...st() }
q('.zoom-readout').click(); await sleep(300); res.readoutClick = { rd: rd(), ...st() }
// keys from within the player
const key = (k, extra = {}) => { const t = q('.preview-view'); t.focus(); t.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...extra })) }
key('+'); await sleep(300); res.keyPlus = { rd: rd(), ...st() }
key('-'); await sleep(300); res.keyMinus = { rd: rd(), ...st() }
key('0'); await sleep(300); res.key0 = { rd: rd(), ...st() }
// ctrl+wheel zoom at pointer
const v = q('.preview-view'); const vb = v.getBoundingClientRect()
v.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, ctrlKey: true, clientX: vb.left + vb.width * 0.8, clientY: vb.top + vb.height * 0.5, bubbles: true, cancelable: true }))
await sleep(400); res.ctrlWheelIn = { rd: rd(), ...st() }
v.dispatchEvent(new WheelEvent('wheel', { deltaY: 300, ctrlKey: true, clientX: vb.left + vb.width * 0.5, clientY: vb.top + vb.height * 0.5, bubbles: true, cancelable: true }))
await sleep(400); res.ctrlWheelOut = { rd: rd(), ...st() }
// pan: zoom to 200% then middle-drag
click('Zoom 100%'); await sleep(200); click('Zoom in'); await sleep(200); click('Zoom in'); await sleep(300)
res.preDrag = { rd: rd(), ...st() }
const ptr = (type, x, y, extra) => v.dispatchEvent(new PointerEvent(type, { pointerId: 1, clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType: 'mouse', ...extra }))
const cx = vb.left + vb.width / 2, cy = vb.top + vb.height / 2
ptr('pointerdown', cx, cy, { button: 1, buttons: 4 }); ptr('pointermove', cx - 120, cy - 60, { button: 1, buttons: 4 }); ptr('pointerup', cx - 120, cy - 60, { button: 1, buttons: 0 })
await sleep(300); res.middleDrag = { rd: rd(), ...st() }
// Space + drag
window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }))
ptr('pointerdown', cx, cy, { button: 0, buttons: 1 }); ptr('pointermove', cx + 80, cy + 40, { button: 0, buttons: 1 }); ptr('pointerup', cx + 80, cy + 40, { button: 0, buttons: 0 })
window.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }))
await sleep(300); res.spaceDrag = { rd: rd(), ...st() }
return res
