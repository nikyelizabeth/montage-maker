// F8: leave layout editing, add a 5th panel (Add panel), see Panel 5 in Timeline + Panels card, delete it from the Timeline menu, undo.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const click = (label, root = document) => { const b = [...root.querySelectorAll('button')].find((e) => e.textContent.trim().startsWith(label)); b?.click(); return !!b }
const out = {}
click('Done'); await wait(400)
out.add = click('+ Add panel'); await wait(900)
out.after = { scenePanels: sc().panels.length, projectPanels: eng.project.panels.length, layout: eng.project.render.layout, idx: sc().panels.map((q) => q.index) }
const sct = document.querySelector('.tl-scroll')
const tr = sct.getBoundingClientRect()
out.panelsHeader = null
// Timeline: right-click the Panel 5 row label
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(100)
sct.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: tr.left + 30, clientY: tr.top + 248 }))
await wait(400)
out.menuHeader = document.querySelector('.context-menu [role="menuitem"]')?.textContent ?? null
const del = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.startsWith('Delete panel'))
del?.click(); await wait(400)
out.confirm = document.querySelector('.panel-menu-confirm')?.innerText ?? null
document.querySelector('.panel-menu-confirm .danger')?.click(); await wait(600)
out.afterDelete = sc().panels.length
document.querySelector('button[title^="Undo"]')?.click(); await wait(600)
out.afterUndo = sc().panels.length
return out
