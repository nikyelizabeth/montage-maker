const m = document.querySelector('.modal-backdrop .modal')
const b = document.querySelector('.modal-backdrop')
const cs = (e) => { const c = getComputedStyle(e); return { pos: c.position, z: c.zIndex, op: c.opacity, vis: c.visibility, disp: c.display, bg: c.backgroundColor, tr: c.transform, anim: c.animationName, clip: c.clipPath } }
const chain = []
for (let e = b; e && e !== document.body; e = e.parentElement) chain.push({ tag: e.tagName, cls: e.className, ...cs(e), r: (({ x, y, width, height }) => [x, y, width, height])(e.getBoundingClientRect()) })
const top = document.elementFromPoint(700, 430)
return { modal: m && cs(m), backdrop: b && cs(b), chain, top: top && { tag: top.tagName, cls: top.className } }
