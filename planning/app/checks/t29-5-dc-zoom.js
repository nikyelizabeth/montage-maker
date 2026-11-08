// Zoom the Timeline in twice (its own "Zoom in" button) and scroll the rows / time a little.
const plus = [...document.querySelectorAll('[aria-label="Zoom in"]')].find((b) => b.closest('.tl-toolbar, [class*=tl-]') && !b.closest('.preview, [class*=preview]')) ?? [...document.querySelectorAll('[aria-label="Zoom in"]')].pop()
plus?.click(); plus?.click()
await new Promise((r) => setTimeout(r, 500))
const s = document.querySelector('.tl-scroll')
if (s) { s.scrollTop = 20; s.scrollLeft = 120 }
await new Promise((r) => setTimeout(r, 1500))
return { plus: !!plus, scroller: s && [s.clientWidth, s.clientHeight, s.scrollLeft, s.scrollTop, s.scrollWidth] }
