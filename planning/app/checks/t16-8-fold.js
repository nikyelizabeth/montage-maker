// B8: click the band's label ("▾ Bgs") to fold it to a thin strip: the panel rows move up by 11 px
// (18 → 7 px); the label's tooltip says how to unfold it. Clicking again unfolds it.
const H = window.__t16
const g = H.tl()
const res = {}
// A panel row's tooltip just under the band, before and after folding.
const rowTip = (y) => {
  H.react('PointerMove', g.x(0.5), y, { buttons: 0 })
  return g.s.title.split('\n')[0]
}
res.label = (() => {
  H.react('PointerMove', g.r.left + 10, g.y, { buttons: 0 })
  return g.s.title
})()
const yRow = g.r.top + g.bandY + 18 + 3
res.before = rowTip(yRow - 9)
H.react('PointerDown', g.r.left + 10, g.y)
H.react('PointerUp', g.r.left + 10, g.y)
await H.wait(300)
res.folded = rowTip(yRow - 9)
H.react('PointerMove', g.r.left + 10, g.r.top + g.bandY + 3, { buttons: 0 })
res.foldedLabel = g.s.title
await H.wait(200)
// Screenshot shows the folded band; unfold afterwards in a second run if needed.
res.pass = /Click to fold/.test(res.label) && /Click to unfold/.test(res.foldedLabel) && res.before !== res.folded && /\.(png|jpg)/.test(res.folded)
return res
