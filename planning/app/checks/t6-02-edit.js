// In-place edit on the selected (whole-frame) text: Ctrl+Enter keeps and redraws the paused frame,
// Esc cancels with no undo step, one undo step per kept edit.
const H = window.__t6
const words = () => H.texts().at(-1).words
const id = H.texts().at(-1).id
const out = { start: words(), time: H.time() }
const b = H.selBox()
const edit = async (value, end) => {
  H.key(H.root(), 'Enter')
  await H.wait(250)
  const ta = H.area()
  if (!ta) return 'no editor'
  H.type(ta, value)
  await H.wait(100)
  if (end === 'keep') H.key(ta, 'Enter', { ctrlKey: true })
  else H.key(ta, 'Escape')
  await H.wait(500)
  return words()
}
const before = H.grab(b)
out.kept1 = await edit('Hello T6', 'keep')
out.closed = !H.area()
out.focusBack = document.activeElement === H.root()
out.undo1 = H.undoLabel()
const after = H.grab(b)
out.pixelsChanged = H.diff(before, after)
out.paused = !H.eng().getState().playing && H.time() === out.time
out.kept2 = await edit('Second', 'keep')
out.cancel = await edit('ZZZ', 'cancel')
out.closedAfterEsc = !H.area()
await H.undo()
out.afterUndo1 = words()
await H.undo()
out.afterUndo2 = words()
out.sameText = H.texts().at(-1).id === id
out.pass = out.kept1 === 'Hello T6' && out.closed && /Edit text/.test(out.undo1 ?? '') && out.pixelsChanged > 0.02 && out.paused && out.kept2 === 'Second' && out.cancel === 'Second' && out.closedAfterEsc && out.afterUndo1 === 'Hello T6' && out.afterUndo2 === 'Your text' && out.sameText
// Leave the kept words showing for the screenshot.
document.querySelector('button[title^="Redo"]')?.click()
await H.wait(400)
out.final = words()
return out
