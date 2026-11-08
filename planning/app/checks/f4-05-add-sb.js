// F4: Preview "Add panel" adds a panel (undoable); Storyboard shows its picture; the Preview stays on its frame.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
const panels = () => e.project.arrangement.scenes[0].panels.length
const before = panels()
const add = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '+ Add panel')
add?.click()
await wait(1000)
const after = panels()
document.querySelector('button[title^="Undo"]')?.click()
await wait(600)
const undone = panels()
add?.click()
await wait(800)
const sb = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Storyboard')
sb?.click()
await wait(5000)
return {
  addBtn: !!add,
  before,
  after,
  undone,
  readded: panels(),
  shots: [...document.querySelectorAll('img.scene-shot')].map((i) => ({ w: i.naturalWidth, ok: i.complete })),
  tiles: document.querySelectorAll('.sb-tile').length,
  playhead: e.now(),
  strayCanvases: document.body.querySelectorAll(':scope > canvas').length
}
