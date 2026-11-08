// F1: Draw panel in focus mode (letterboxed picture): hold a drag with the outline and readout showing.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
eng.pause(); eng.seek(1); await wait(500)
document.querySelector('button[aria-label="Focus preview"]')?.click()
await wait(900)
const focus = !!document.querySelector('.preview.focus')
const btn = [...document.querySelectorAll('.transport button')].find((b) => b.textContent.trim() === 'Draw panel')
btn?.click()
await wait(300)
const root = document.querySelector('.layer-handles')
const r = root.getBoundingClientRect()
const at = (fx, fy) => ({ x: r.left + fx * r.width, y: r.top + fy * r.height })
const ptr = (el, type, p, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: p.x, clientY: p.y, ...o }))
const a = at(0.05, 0.1); const b = at(0.3, 0.4)
ptr(root, 'pointerdown', a)
for (let i = 1; i <= 8; i++) { ptr(root, 'pointermove', { x: a.x + ((b.x - a.x) * i) / 8, y: a.y + ((b.y - a.y) * i) / 8 }); await wait(16) }
await wait(200)
window.__f1 = { root, ptr, release: () => ptr(root, 'pointerup', b, { buttons: 0 }) }
const band = document.querySelector('.draw-band')
return { focus, pressed: btn?.getAttribute('aria-pressed'), band: !!band, readout: band?.innerText ?? null, picture: { w: Math.round(r.width), h: Math.round(r.height) }, panels: eng.project.arrangement.scenes[0].panels.length }
