// F8b: two drags were made (resize, move) and one taken back with Esc: Ctrl+Z twice returns the generated layout, a third does nothing to it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const lay = () => JSON.stringify(window.__mmPreview.project.arrangement.scenes[0].layout).slice(0, 50)
const undoBtn = () => [...document.querySelectorAll('button')].find((b) => /^Undo/.test(b.title || '') || /^Undo/.test(b.getAttribute('aria-label') || ''))
const out = { start: lay(), undoTitle: undoBtn()?.title ?? null }
const key = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true }))
key(); await wait(400); out.afterUndo1 = lay()
key(); await wait(400); out.afterUndo2 = lay()
key(); await wait(400); out.afterUndo3 = lay()
return out
