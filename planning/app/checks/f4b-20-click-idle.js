const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const nav = document.querySelector('.sb-nav')
const r = nav.getBoundingClientRect()
const x = r.x + r.width * 0.75, y = r.y + r.height / 2
const before = e.now()
for (const type of ['pointerdown', 'pointerup']) nav.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, buttons: type === 'pointerdown' ? 1 : 0, pointerId: 1, isPrimary: true }))
await wait(1000)
const a = e.now()
const tile = [...document.querySelectorAll('.sb-tile')][6]
tile.click()
await wait(1000)
return { before, afterNavPointer: a, afterTileClick: e.now() }
