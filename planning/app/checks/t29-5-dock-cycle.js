// Dock back, zoom in twice, scroll the panel rows, pop out, dock back: zoom/scroll/view state must be the same.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
btn('Dock back')?.click()
await wait(1500)
const snap = () => {
  const c = document.querySelector('.tl-canvas'), s = document.querySelector('.tl-scroll')
  const tv = {}
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/timelineView|timeline-view|tlview/i.test(k)) tv[k] = localStorage.getItem(k) } } catch {}
  return { has: !!c, canvas: c && [c.width, c.height], scroller: s && [s.clientWidth, s.clientHeight, s.scrollLeft, s.scrollTop], title: document.querySelector('.tl-zoom, [title*="oom"]')?.title ?? null, tv }
}
const plus = [...document.querySelectorAll('.tl-toolbar button, button')].find((b) => b.textContent.trim() === '+' && b.closest('[class*=tl]'))
plus?.click(); plus?.click()
await wait(500)
const s = document.querySelector('.tl-scroll')
if (s) s.scrollTop = 20
await wait(500)
const before = snap()
const pop = document.querySelector('[aria-label="Show Timeline in its own window"]')
pop?.click()
await wait(2500)
const popped = { hasCanvasHere: !!document.querySelector('.tl-canvas'), text: document.body.innerText.includes('shown in a separate window') }
btn('Dock back')?.click()
await wait(2500)
const after = snap()
return { clickedPlus: !!plus, before, popped, after, sameScroller: JSON.stringify(before.scroller) === JSON.stringify(after.scroller), sameView: JSON.stringify(before.tv) === JSON.stringify(after.tv) }
