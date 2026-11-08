// Probe: tooltips through the React handler at the ruler, the band and a row; errors caught.
const H = window.__t16
const g = H.tl()
const out = {}
const tip = (x, y) => {
  try {
    H.react('PointerMove', x, y, { buttons: 0 })
    return g.s.title
  } catch (e) {
    return 'ERR ' + String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' / ') : e)
  }
}
out.ruler = tip(g.x(1), g.r.top + 5)
out.band = tip(g.x(0.5), g.y)
out.band2 = tip(g.x(4), g.y)
out.up = (() => { try { H.react('PointerUp', g.x(1), g.y); return 'ok' } catch (e) { return String(e) } })()
out.ruler2 = tip(g.x(1), g.r.top + 5)
out.band3 = tip(g.x(4), g.y)
return out
