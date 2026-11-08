const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const out = {}
out.before = { panels: sc().panels.length, projectPanels: eng.project.panels.length }
const label = [...document.querySelectorAll('.timeline *')].find((e) => e.children.length === 0 && /^Panel 5\b/.test(e.textContent.trim()))
out.label = label ? label.className + '|' + label.textContent.trim() : null
if (label) {
  label.scrollIntoView({ block: 'center' })
  await wait(300)
  const r = label.getBoundingClientRect()
  label.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: r.left + 10, clientY: r.top + r.height / 2 }))
  await wait(500)
}
out.menuHeader = document.querySelector('.context-menu [role="menuitem"]')?.textContent ?? null
const del = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((e) => e.textContent.startsWith('Delete panel'))
del?.click(); await wait(400)
out.confirm = document.querySelector('.panel-menu-confirm')?.innerText ?? null
document.querySelector('.panel-menu-confirm .danger')?.click(); await wait(700)
out.afterDelete = sc().panels.length
document.querySelector('button[title^="Undo"]')?.click(); await wait(700)
out.afterUndoDelete = sc().panels.length
return out
