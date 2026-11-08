const wait = (ms) => new Promise((r) => setTimeout(r, ms))
window.resizeTo(520, 860); await wait(1200)
const tb = document.querySelector('.tl-toolbar')
const rows = new Set([...tb.children].map((c) => Math.round(c.getBoundingClientRect().top)))
return { inner: window.innerWidth, toolbarW: tb.clientWidth, toolbarH: tb.getBoundingClientRect().height, rowTops: [...rows], transport: document.querySelector('.transport-bar')?.className, items: [...tb.children].map((c) => (c.getAttribute('aria-label') || c.textContent.trim().slice(0, 14)) + '@' + Math.round(c.getBoundingClientRect().top)) }
