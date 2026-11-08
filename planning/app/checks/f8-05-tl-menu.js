// F8: expand the Timeline's Panels group (click its header), then right-click each panel row label and report the menu.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const sc = document.querySelector('.tl-scroll')
sc.scrollTop = 0
sc.dispatchEvent(new Event('scroll'))
await wait(300)
const r = sc.getBoundingClientRect()
const ptr = (type, x, y) => sc.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, pointerType: 'mouse', clientX: r.left + x, clientY: r.top + y }))
ptr('pointerdown', 14, 64); await wait(60); ptr('pointerup', 14, 64)
await wait(500)
const found = []
for (const y of [60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100]) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  await wait(60)
  sc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 30, clientY: r.top + y }))
  await wait(150)
  const m = document.querySelector('.context-menu')
  found.push({ y, first: m?.querySelector('[role="menuitem"]')?.textContent.trim() ?? null, n: m?.querySelectorAll('[role="menuitem"]').length ?? 0 })
}
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
return { found }
