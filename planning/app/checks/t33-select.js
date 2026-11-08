const t = window.__t33
// The timeline is a canvas: click at the clip photo2.png (lane P1, scene 1) at the 900x700 layout.
const x = innerWidth * 0.84, y = innerHeight * 0.795
const el = document.elementFromPoint(x, y)
const o = { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, clientX: x, clientY: y }
el.dispatchEvent(new PointerEvent('pointerdown', { ...o, buttons: 1 }))
el.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 }))
await t.sleep(800)
const heads = [...document.querySelectorAll('.region-body h3, .region-body h4')].map((e) => e.textContent.trim()).slice(0, 12)
return { el: t.desc(el), heads, ...t.audit() }
