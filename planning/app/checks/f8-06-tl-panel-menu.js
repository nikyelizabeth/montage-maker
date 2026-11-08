// F8: right-click panel 3's row label in the Timeline: the panel menu opens (same groups as in the Preview); expand Arrange to see the montage-wide items.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const sc = document.querySelector('.tl-scroll')
const r = sc.getBoundingClientRect()
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(100)
sc.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 30, clientY: r.top + 168 }))
await wait(400)
const m = document.querySelector('.context-menu')
const arrange = [...(m?.querySelectorAll('[role="menuitem"]') ?? [])].find((e) => e.textContent.trim().startsWith('Arrange'))
arrange?.click()
await wait(300)
const items = [...(document.querySelector('.context-menu')?.querySelectorAll('[role="menuitem"], .menu-sep') ?? [])].map((e) => (e.classList.contains('menu-sep') ? '---' : e.textContent.trim() + (e.disabled ? ' (disabled)' : '')))
return { open: !!m, items, selected: document.querySelector('.tl-scroll') ? 'ok' : null }
