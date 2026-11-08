// With the rectangle selected: an Alt drag, then a plain drag, reporting the box after each.
const H = window.__t10
const L = () => H.proj().arrangement.layers.at(-1)
const cx = () => +(L().x + L().w / 2).toFixed(4)
const r = { start: cx(), sel0: !!document.querySelector('.layer-box') }
const c0 = cx()
await H.drag([c0, 0.45], [c0 + 0.05, 0.45], { altKey: true })
r.afterAlt = cx()
r.sel1 = !!document.querySelector('.layer-box')
const c1 = cx()
await H.drag([c1, 0.45], [c1 + 0.05, 0.45])
r.afterPlain = cx()
r.sel2 = !!document.querySelector('.layer-box')
r.undo = H.undoLabel()
return r
