const sc = document.querySelector('.tl-scroll')
const r = sc.getBoundingClientRect()
const leaves = [...sc.querySelectorAll('*')].filter((e) => e.children.length === 0 && e.textContent.trim()).map((e) => { const b = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 24), cls: e.className, x: Math.round(b.left - r.left), y: Math.round(b.top - r.top) } }).filter((x) => x.x < 120).slice(0, 30)
return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, scrollTop: sc.scrollTop, leaves }
