// F8b: panel 1 selected, then start playback and leave it running: the handles are gone in the screenshot.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const B = window.__b
B.lh.scrollIntoView({ block: 'center' }); await wait(200)
await B.click(0.25, 0.25)
const before = document.querySelectorAll('.pdirect-handle').length
window.__mmPreview.play(); await wait(700)
return { before, whilePlaying: document.querySelectorAll('.pdirect-handle').length, playing: window.__mmPreview.getState().playing }
