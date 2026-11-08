const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const s = document.querySelector('.splitter.horizontal')
s.focus()
for (let i = 0; i < 4; i++) { s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', shiftKey: true, bubbles: true, cancelable: true })); await wait(150) }
await wait(500)
const sc = [...document.querySelectorAll('canvas.tl-canvas')].map((c) => JSON.stringify(c.getBoundingClientRect()))
return sc
