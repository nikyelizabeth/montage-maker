const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const H = {
  wait, eng,
  at: (fx, fy) => { const r = document.querySelector('.layer-handles').getBoundingClientRect(); return { x: r.left + fx * r.width, y: r.top + fy * r.height } },
  ptr: (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o })),
  clickPic: async (fx, fy) => { const p = H.at(fx, fy); const el = document.elementFromPoint(p.x, p.y); H.ptr(el, 'pointerdown', p.x, p.y); H.ptr(el, 'pointerup', p.x, p.y); await wait(300) },
  cardBtn: (t) => [...document.querySelectorAll('.panel-card button')].find((b) => b.textContent.trim().startsWith(t)),
  seek: async (t) => { eng().pause(); eng().seek(t); await wait(600) },
  /** canvas pixel at fraction of the preview picture */
  px: (fx, fy) => {
    const c = document.querySelector('.preview-stage canvas') ?? document.querySelector('canvas')
    const x = Math.round(fx * c.width), y = Math.round(fy * c.height)
    const g = c.getContext('2d')
    if (g) { const d = g.getImageData(x, y, 1, 1).data; return [d[0], d[1], d[2]] }
    return null
  }
}
window.__t32 = H
await H.seek(1)
await H.clickPic(0.25, 0.25)
return {
  card: document.querySelector('.panel-card')?.textContent?.slice(0, 300) ?? null,
  cardButtons: [...document.querySelectorAll('.panel-card button')].map((b) => b.textContent.trim()),
  canvases: [...document.querySelectorAll('canvas')].map((c) => [c.width, c.height, c.className, c.parentElement?.className]),
  mode: document.querySelector('.segmented .active, .seg .active')?.textContent
}
