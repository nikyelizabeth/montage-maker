// F5b: label-column controls through the timeline's own handlers: eye, opacity (row menu), move down, lock, delete with confirm; each one undo step.
const H = window.__f5
const wait = H.wait
const s = document.querySelector('.tl-scroll')
const R = s.getBoundingClientRect()
const bgY = 18 + 18 + 16
const rowY = (k) => R.top + bgY + (1 - k) * 18 + 9 // two layers: top layer (k=1) first
const layers = () => { const v = H.stack()?.v; return v ? [v, ...(v.layers ?? [])] : [] }
const colourOf = (l) => l?.options?.[0]?.color ?? l?.options?.[0]?.sourceId
const menuItems = () => [...document.querySelectorAll('.context-menu button, [role="menu"] button, [role="menuitem"]')]
const pick = async (re) => {
  const b = menuItems().find((x) => re.test(x.textContent.trim()))
  b?.click()
  await wait(300)
  return !!b
}
const out = {}
const base = JSON.stringify(layers())
// 1. Eye on the top layer: hidden, one undo step; again to show.
H.react('PointerDown', R.left + 8, rowY(1))
await wait(300)
out.hidden = layers()[1]?.enabled === false
out.hiddenUndo = H.undoLabel()
await H.undo()
out.afterUndo1 = JSON.stringify(layers()) === base
// 2. Opacity from the row menu.
H.react('ContextMenu', R.left + 40, rowY(1))
await wait(300)
out.menuItems = menuItems().map((x) => x.textContent.trim())
out.pickedOpacity = await pick(/Opacity 75%/)
out.opacity75 = layers()[1]?.opacity === 0.75
out.opacityUndo = H.undoLabel()
await H.undo()
out.afterUndo2 = JSON.stringify(layers()) === base
// 3. Move the top layer down.
H.react('ContextMenu', R.left + 40, rowY(1))
await wait(300)
out.pickedMove = await pick(/Move layer down/)
out.moved = colourOf(layers()[0]) === '#ff0000' && colourOf(layers()[1]) === 'bgv'
await H.undo()
out.afterUndo3 = JSON.stringify(layers()) === base
// 4. Lock (x 14-28), then a change is refused; unlock.
H.react('PointerDown', R.left + 20, rowY(1))
await wait(300)
out.locked = layers()[1]?.locked === true
H.react('ContextMenu', R.left + 40, rowY(1))
await wait(300)
const items = menuItems()
out.lockedDisabled = items.filter((x) => /Opacity|Delete|Hide/.test(x.textContent) && x.disabled).length
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(200)
await H.undo()
out.afterUndo4 = JSON.stringify(layers()) === base
// 5. Delete with confirm.
H.react('ContextMenu', R.left + 40, rowY(1))
await wait(300)
out.pickedDelete = await pick(/Delete layer/)
const dlg = [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === 'Delete layer')
out.confirmShown = !!dlg
dlg?.click()
await wait(400)
out.deleted = layers().length === 1
await H.undo()
out.afterUndo5 = JSON.stringify(layers()) === base
out.pass = out.hidden && out.afterUndo1 && out.opacity75 && out.afterUndo2 && out.moved && out.afterUndo3 && out.locked && out.afterUndo4 && out.confirmShown && out.deleted && out.afterUndo5
return out
