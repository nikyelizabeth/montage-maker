const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const key = () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true }))
const out = { before: { scene: sc().panels.length, project: eng.project.panels.length } }
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(200)
const s = document.querySelector('.tl-scroll')
s.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: 30, clientY: 736 }))
await wait(500)
out.header = document.querySelector('.context-menu [role="menuitem"]')?.textContent ?? null
const del = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.startsWith('Delete panel'))
out.delItem = del?.textContent
del?.click(); await wait(500)
out.confirm = document.querySelector('.panel-menu-confirm')?.innerText ?? null
document.querySelector('.panel-menu-confirm .danger')?.click(); await wait(800)
out.afterDelete = { scene: sc().panels.length, project: eng.project.panels.length }
key(); await wait(800)
out.afterUndoDelete = { scene: sc().panels.length, project: eng.project.panels.length }
key(); await wait(800)
out.afterUndoAdd = { scene: sc().panels.length, project: eng.project.panels.length, layout: eng.project.render.layout }
return out
