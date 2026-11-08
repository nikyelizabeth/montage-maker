const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const lay = () => JSON.stringify(window.__mmPreview.project.arrangement.scenes[0].layout).slice(0, 50)
const before = lay()
document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', code: 'KeyZ', ctrlKey: true, bubbles: true, cancelable: true }))
await wait(800)
return { before, afterUndo: lay(), handles: document.querySelectorAll('.pdirect-handle').length }
