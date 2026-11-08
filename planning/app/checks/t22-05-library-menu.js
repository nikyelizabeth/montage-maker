// T22: in the Library tab, right-click an item → "Add to panel 2…" opens the dialog with the Library item.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Library')
tab?.click()
await wait(1200)
const cards = [...document.querySelectorAll('.lib-card, .lib-row')]
const res = { libraryItems: cards.length, empty: !!document.querySelector('.library-empty') }
if (!cards.length) {
  res.pass = null
  res.why = 'no Library items in the isolated data'
  return res
}
const card = cards.find((c) => !c.querySelector('.thumb-placeholder')) ?? cards[0]
const r = card.getBoundingClientRect()
card.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + 30, clientY: r.top + 30, button: 2 }))
await wait(300)
res.menu = [...document.querySelectorAll('.context-menu [role="menuitem"]')].map((b) => b.textContent.trim())
;[...document.querySelectorAll('.context-menu [role="menuitem"]')].find((b) => b.textContent.includes('Add to panel 2'))?.click()
await wait(400)
const dlg = document.querySelector('.panel-add')
res.dialog = dlg ? [...dlg.querySelectorAll('p')].map((p) => p.textContent.trim()).slice(0, 2) : null
res.pass = res.menu.includes('Add to panel 2…') && !!dlg && /Library item/.test(res.dialog.join(' '))
dlg && [...dlg.querySelectorAll('.modal-actions button')].find((b) => b.textContent.trim() === 'Cancel') && null
return res
