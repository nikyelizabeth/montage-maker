// F8b: click panel 1 (top-left) on the Preview: its 8 handles show right away; layout unchanged (a click only selects).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const lh = document.querySelector('.layer-handles')
lh.scrollIntoView({ block: 'center' })
await wait(300)
const at = (fx, fy) => { const r = lh.getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } }
const ptr = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
window.__b = { wait, at, ptr, lh,
  click: async (fx, fy, dx = 0, dy = 0) => { const p = at(fx, fy); const el = document.elementFromPoint(p.x, p.y); ptr(el, 'pointerdown', p.x, p.y); ptr(el, 'pointerup', p.x + dx, p.y + dy); await wait(300) },
  state: () => ({ handles: document.querySelectorAll('.pdirect-handle').length, frame: !!document.querySelector('.pdirect-frame'), layout: JSON.stringify(window.__mmPreview.project.arrangement.scenes[0].layout).slice(0, 60), card: document.querySelector('.panel-card-head strong')?.textContent ?? null, undo: document.querySelector('button[title^="Undo"]')?.title ?? null, cursor: lh.style.cursor }) }
const before = window.__b.state()
await window.__b.click(0.25, 0.25, 1, 1)
return { before, after: window.__b.state() }
