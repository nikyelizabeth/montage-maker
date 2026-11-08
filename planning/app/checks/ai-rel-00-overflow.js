// Finds what makes the main window scroll horizontally.
const de = document.documentElement
const out = { inner: [innerWidth, innerHeight], docScrollW: de.scrollWidth, docClientW: de.clientWidth, bodyScrollW: document.body.scrollWidth, bodyClientW: document.body.clientWidth }
const wide = []
for (const el of document.querySelectorAll('body *')) {
  const r = el.getBoundingClientRect()
  if (r.width && r.right > de.clientWidth + 0.5) wide.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), right: Math.round(r.right), w: Math.round(r.width) })
}
out.wide = wide.slice(0, 15)
const scrollers = []
for (const el of document.querySelectorAll('body, body *')) {
  if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
    const cs = getComputedStyle(el)
    scrollers.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), sw: el.scrollWidth, cw: el.clientWidth, ox: cs.overflowX })
  }
}
out.scrollers = scrollers.slice(0, 15)
out.hash = location.hash
return out
