const wait = (ms) => new Promise((r) => setTimeout(r, ms))
window.resizeTo(420, 520)
await wait(800)
const bar = document.querySelector('.transport-bar')
const r = bar?.getBoundingClientRect()
const tb = bar?.parentElement
const btns = [...(bar?.querySelectorAll('button, select') ?? [])].map((b) => { const q = b.getBoundingClientRect(); return { n: (b.getAttribute('aria-label') || b.textContent).trim().slice(0, 18), x: Math.round(q.left), w: Math.round(q.width), vis: q.right <= innerWidth && q.width > 0 } })
return { win: [innerWidth, innerHeight], narrowClass: bar?.className, bar: r && [Math.round(r.left), Math.round(r.width)], parentW: tb?.clientWidth, parentScrollW: tb?.scrollWidth, btns }
