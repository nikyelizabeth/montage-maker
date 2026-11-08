const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const proj = () => window.__mmPreview.project
const names = () => (proj().panels ?? []).map((p) => p?.name ?? null)
const count = () => proj().arrangement.scenes[0].panels.length
const ctx = async (y, label) => {
  const el = document.elementFromPoint(20, y)
  el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 20, clientY: y, button: 2 }))
  await wait(200)
  const it = [...document.querySelectorAll('[role=menuitem]')].find((e) => e.textContent.trim().startsWith(label))
  const dis = it?.disabled
  if (it && !dis) it.click()
  await wait(400)
  return !!it && !dis
}
const undo = async () => { document.querySelector('button[title^="Undo"]')?.click(); await wait(500) }
const setVal = (inp, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })) }
const rowY = (i) => 597 + i * 40
document.querySelector('.title-prompt input')?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await wait(200)
out.start ={ n: count(), names: names() }
// Rename panel 2
out.renameMenu = await ctx(rowY(1), 'Rename panel')
const inp = document.querySelector('.title-prompt input')
out.promptFocus = inp?.tagName
setVal(inp, 'Left'); await wait(100)
inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await wait(500)
out.afterRename = names()
out.textHasName = {
  panelsPanel: [...document.querySelectorAll('strong')].map((e) => e.textContent.trim()).filter((t) => /Left|^P\d/.test(t)),
  bodyHasLeft: document.body.innerText.includes('Left'),
  selects: [...document.querySelectorAll('select option')].map((o) => o.textContent.trim()).filter((t) => /Panel \d/.test(t)).slice(0, 8)
}
// Move panel 2 down and undo
out.moveDown = await ctx(rowY(1), 'Move panel down')
out.afterMove = names()
await undo(); out.afterMoveUndo = names()
// Move panel 2 up and undo
out.moveUp = await ctx(rowY(1), 'Move panel up')
out.afterMoveUp = names()
await undo(); out.afterMoveUpUndo = names()
// Remove panel 3 with confirmation
out.removeMenu = await ctx(rowY(2), 'Remove panel 3')
const dlg = document.querySelector('[role=dialog], [role=alertdialog]')
out.dialogText = dlg?.innerText.slice(0, 300)
out.countBeforeConfirm = count()
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Remove panel')?.click(); await wait(600)
out.afterRemove = { n: count(), names: names() }
await undo(); out.afterRemoveUndo = { n: count(), names: names() }
return out
