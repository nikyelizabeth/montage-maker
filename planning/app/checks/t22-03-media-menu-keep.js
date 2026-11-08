// T22: right-click photo1.jpg in Media → "Add to panel 2…" → the dialog has it ticked → keep the montage
// as it is (default) → nothing placed moves, panel 2 owns photo1. Then Undo.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const proj = () => eng().project
for (let i = 0; i < 20 && !(eng() && proj()?.media?.length); i++) await wait(500)
const scenes = () => JSON.stringify(proj().arrangement.scenes)
const before = scenes()
const card = [...document.querySelectorAll('.library .card')].find((c) => c.textContent.includes('photo1.jpg'))
if (!card) return { pass: false, why: 'photo1 card not shown' }
const r = card.getBoundingClientRect()
card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 40, clientY: r.top + 40, button: 2 }))
await wait(300)
const menu = [...document.querySelectorAll('.context-menu [role="menuitem"]')].map((b) => b.textContent.trim())
const item = [...document.querySelectorAll('.context-menu [role="menuitem"]')].find((b) => b.textContent.includes('Add to panel 2'))
item?.click()
await wait(400)
const dlg = document.querySelector('.panel-add')
const ticked = dlg ? [...dlg.querySelectorAll('.panel-card-list li')].filter((li) => li.querySelector('input').checked).map((li) => li.textContent.trim()) : null
const add = dlg && [...dlg.querySelectorAll('.modal-actions button')].find((b) => b.textContent.startsWith('Add'))
add?.click()
await wait(600)
const p = proj()
const res = {
  menu,
  ticked,
  unchanged: scenes() === before,
  edited: p.arrangement.edited,
  source2: p.panels[1].source,
  own2: p.media.filter((m) => m.panels.includes(1)).map((m) => m.name),
  undo: document.querySelector('button[title^="Undo"]')?.title,
  toast: document.querySelector('.toast')?.textContent
}
await wait(200)
res.pass = menu.includes('Add to panel 2…') && ticked?.length === 1 && /photo1/.test(ticked[0]) && res.unchanged && res.source2 === 'assigned' && res.own2.includes('photo1.jpg') && /Add files to panel 2/.test(res.undo ?? '')
return res
