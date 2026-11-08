// Defines window.__t33 = { audit, clickText, sleep } for the other t33 checks (run once after each app start).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const desc = (e) => {
  const c = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).slice(0, 2).join('.')
  const t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)
  return e.tagName.toLowerCase() + (c ? '.' + c : '') + (t ? ` "${t}"` : '')
}
const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
const audit = (root = document) => {
  const scrollers = [], clipped = []
  for (const e of root.querySelectorAll('*')) {
    if (!vis(e)) continue
    const cs = getComputedStyle(e)
    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) scrollers.push(desc(e) + ` sw=${e.scrollWidth} cw=${e.clientWidth}`)
  }
  for (const e of root.querySelectorAll('button,input,select,textarea,label,p,h3,h4,li,.field,.row')) {
    if (!vis(e)) continue
    const r = e.getBoundingClientRect()
    if (r.right < 0 || r.left > innerWidth) continue
    let p = e.parentElement
    while (p && p !== document.body) { if (getComputedStyle(p).overflowX !== 'visible') break; p = p.parentElement }
    if (!p) continue
    const pr = p.getBoundingClientRect()
    if (r.right > pr.right + 1.5 || r.left < pr.left - 1.5) { if (!clipped.some((c) => c.startsWith(desc(e)))) clipped.push(`${desc(e)} L=${Math.round(r.left)} R=${Math.round(r.right)} cont=${desc(p)} ${Math.round(pr.left)}..${Math.round(pr.right)}`) }
    const tag = e.tagName.toLowerCase()
    if (e.scrollWidth > e.clientWidth + 2 && ['button', 'label', 'p'].includes(tag) && getComputedStyle(e).overflowX === 'visible') clipped.push(`overflow-self ${desc(e)} sw=${e.scrollWidth} cw=${e.clientWidth}`)
  }
  return { win: [innerWidth, innerHeight], doc: document.documentElement.scrollWidth > innerWidth, scrollers: scrollers.slice(0, 12), clipped: clipped.slice(0, 20) }
}
const clickText = async (t, sel = 'button') => {
  const b = [...document.querySelectorAll(sel)].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(t))
  if (b) { b.click(); await sleep(600) }
  return !!b
}
window.__t33 = { audit, clickText, sleep, desc }
await clickText('Keep changes')
return 'ok'
