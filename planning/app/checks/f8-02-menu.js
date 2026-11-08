// F8: Advanced mode, right-click panel 2 on the Preview picture: the grouped menu opens and the panel is selected.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Advanced')?.click()
await wait(600)
const eng = window.__mmPreview
eng.pause(); eng.seek(1); await wait(600)
const lh = document.querySelector('.layer-handles')
lh.scrollIntoView({ block: 'center' })
await wait(300)
const r = lh.getBoundingClientRect()
const x = r.left + r.width * 0.75
const y = r.top + r.height * 0.25
lh.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y }))
await wait(500)
const menu = document.querySelector('.context-menu')
const items = [...(menu?.querySelectorAll('[role="menuitem"], .menu-sep') ?? [])].map((e) => (e.classList.contains('menu-sep') ? '---' : e.textContent.trim() + (e.disabled ? ' (disabled)' : '')))
return { open: !!menu, items, card: document.querySelector('.panel-card-head')?.innerText ?? null }
