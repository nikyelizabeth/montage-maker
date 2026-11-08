const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await wait(200)
const cands = [...document.querySelectorAll('.timeline, .timeline *')].filter((e) => { const o = getComputedStyle(e).overflowY; return /(auto|scroll)/.test(o) && e.scrollHeight > e.clientHeight + 2 })
const info = cands.map((e) => [e.className, e.scrollTop, e.scrollHeight, e.clientHeight])
cands.forEach((e) => (e.scrollTop = 0))
await wait(300)
const labels = [...document.querySelectorAll('.timeline *')].filter((e) => e.children.length === 0 && e.textContent.trim()).map((e) => { const b = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), Math.round(b.left), Math.round(b.top)] }).filter((x) => x[1] < 90 && x[2] > 740)
return { info, labels }
