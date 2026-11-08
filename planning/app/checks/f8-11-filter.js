// F8: Preview right-click on panel 1 > Add > Filter / effect…: the Effects section opens at the "Panel in a scene" scope for that panel.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
eng.pause(); eng.seek(1); await wait(500)
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(150)
const lh = document.querySelector('.layer-handles')
const r = lh.getBoundingClientRect()
lh.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + r.width * 0.25, clientY: r.top + r.height * 0.2 }))
await wait(400)
const item = (t) => [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.trim().startsWith(t))
item('Add')?.click(); await wait(250)
item('Filter')?.click(); await wait(1500)
const sec = document.querySelector('[data-section="effects"]')
const scope = sec?.querySelector('.scope-bar .active')?.textContent ?? null
const panelSel = [...(sec?.querySelectorAll('select') ?? [])].map((s) => s.value + ':' + s.selectedOptions[0]?.textContent)
sec?.scrollIntoView({ block: 'start' })
return { section: !!sec, closed: sec?.classList.contains('closed'), scope, panelSel }
