const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const desc = (e) => {
  const c = (typeof e.className === 'string' ? e.className : '').trim().split(/\s+/).slice(0, 2).join('.')
  const t = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)
  return e.tagName.toLowerCase() + (c ? '.' + c : '') + (t ? ` "${t}"` : '')
}
const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' }
const audit = () => {
  const scrollers = [], clipped = []
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e)) continue
    const cs = getComputedStyle(e)
    if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && e.scrollWidth > e.clientWidth + 1) scrollers.push(desc(e) + ` sw=${e.scrollWidth} cw=${e.clientWidth}`)
  }
  for (const e of document.querySelectorAll('button,input,select,textarea,label,p,h3,h4,li,.field,.row')) {
    if (!vis(e)) continue
    const r = e.getBoundingClientRect()
    let p = e.parentElement
    while (p && p !== document.body) { if (getComputedStyle(p).overflowX !== 'visible') break; p = p.parentElement }
    if (!p) continue
    const pr = p.getBoundingClientRect()
    if (r.right > pr.right + 1.5 || r.left < pr.left - 1.5) { if (!clipped.some((c) => c.startsWith(desc(e)))) clipped.push(`${desc(e)} right=${Math.round(r.right)} cont=${desc(p)} ${Math.round(pr.right)}`) }
    const tag = e.tagName.toLowerCase()
    if (e.scrollWidth > e.clientWidth + 2 && ['button', 'label', 'p'].includes(tag) && getComputedStyle(e).overflowX === 'visible') clipped.push(`overflow-self ${desc(e)} sw=${e.scrollWidth} cw=${e.clientWidth}`)
  }
  return { doc: document.documentElement.scrollWidth > innerWidth, scrollers: scrollers.slice(0, 12), clipped: clipped.slice(0, 20) }
}
const clickText = async (t, sel = 'button') => {
  const b = [...document.querySelectorAll(sel)].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(t))
  if (b) { b.click(); await sleep(500) }
  return !!b
}
const res = {}
const step = async (name, fn) => { try { if (fn) await fn() } catch (e) { res[name + '!'] = String(e) } await sleep(400); const a = audit(); if (a.doc || a.scrollers.length || a.clipped.length) res[name] = a }
await clickText('Keep changes')
// expand every collapsed section
for (const h of [...document.querySelectorAll('[aria-expanded="false"]')]) { try { h.click() } catch {} }
await sleep(600)
await step('main')
await step('clip', async () => { const c = [...document.querySelectorAll('div,span')].find((x) => x.children.length === 0 && /^photo2/.test(x.textContent.trim())); c?.click() })
await step('scene-click', async () => { const c = [...document.querySelectorAll('div,span')].find((x) => x.children.length === 0 && /^Title card . background/.test(x.textContent.trim())); c?.click() })
await step('export', async () => { document.querySelector('.export-btn')?.click(); await sleep(800) })
res.dialogs = [...document.querySelectorAll('[role=dialog]')].map(desc)
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await sleep(400)
await step('mixer', async () => { await clickText('Mixer') })
await step('mixer-close', async () => { await clickText('Mixer') })
res.win = [innerWidth, innerHeight]
return res
