// F8: Ctrl+Z (undo the delete), Ctrl+Z again (undo the add): panel count 4 -> 5 -> 4.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = window.__mmPreview
const sc = () => eng.project.arrangement.scenes[0]
const key = (shift = false) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: shift, bubbles: true, cancelable: true }))
const out = { start: sc().panels.length }
key(); await wait(700)
out.afterUndo1 = sc().panels.length
key(); await wait(700)
out.afterUndo2 = sc().panels.length
key(true); await wait(700); key(true); await wait(700)
out.afterRedo2 = sc().panels.length
return out
