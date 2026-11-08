// Reports horizontally overflowing scroll containers and elements poking out of / clipped by their container.
const desc = (e) => {
  const c = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).slice(0, 2).join('.')
  const t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)
  return e.tagName.toLowerCase() + (c ? '.' + c : '') + (t ? ` "${t}"` : '')
}
const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
const scrollers = []
const clipped = []
for (const e of document.querySelectorAll('body *')) {
  if (!vis(e)) continue
  const cs = getComputedStyle(e)
  if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) scrollers.push(desc(e) + ` sw=${e.scrollWidth} cw=${e.clientWidth}`)
}
// elements whose box sticks out of the nearest ancestor that clips or scrolls
for (const e of document.querySelectorAll('button,input,select,textarea,label,p,h3,h4,li,.field,.row')) {
  if (!vis(e)) continue
  const r = e.getBoundingClientRect()
  let p = e.parentElement
  while (p && p !== document.body) {
    const cs = getComputedStyle(p)
    if (cs.overflowX !== 'visible') break
    p = p.parentElement
  }
  if (!p) continue
  const pr = p.getBoundingClientRect()
  if (r.right > pr.right + 1.5 || r.left < pr.left - 1.5) {
    if (!clipped.some((c) => c.startsWith(desc(e)))) clipped.push(`${desc(e)} right=${Math.round(r.right)} cont=${desc(p)} ${Math.round(pr.right)}`)
  }
  // text clipped inside own box
  if (e.scrollWidth > e.clientWidth + 2 && ['button', 'label', 'p', 'li'].includes(e.tagName.toLowerCase()) && getComputedStyle(e).overflowX === 'visible') {
    if (e.tagName !== 'LI') clipped.push(`overflow-self ${desc(e)} sw=${e.scrollWidth} cw=${e.clientWidth}`)
  }
}
return { win: [innerWidth, innerHeight], docScroll: document.documentElement.scrollWidth > innerWidth, scrollers: scrollers.slice(0, 25), clipped: clipped.slice(0, 40) }
