// F8: scroll the Timeline to the bottom (the panel rows are below Music / Overlays / Text in Advanced) and report its geometry.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
const sc = document.querySelector('.tl-scroll')
sc.scrollTop = sc.scrollHeight
sc.dispatchEvent(new Event('scroll'))
await wait(500)
const r = sc.getBoundingClientRect()
return { rect: { l: r.left, t: r.top, w: r.width, h: r.height }, scrollTop: sc.scrollTop, scrollH: sc.scrollHeight, clientH: sc.clientHeight }
