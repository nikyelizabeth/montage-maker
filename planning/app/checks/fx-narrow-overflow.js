const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Keep changes')?.click()
await wait(300)
const sc = document.querySelector('.region.right .region-body')
for (const s of document.querySelectorAll('.region.right section[data-section]')) { const h = s.querySelector('.section-toggle'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click() }
await wait(600)
const R = sc.getBoundingClientRect()
const wide = [...sc.querySelectorAll('*')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > R.right + 1 && e.getBoundingClientRect().width > 0).map((e) => `${e.tagName}.${String(e.className).slice(0, 25)} "${e.textContent.trim().slice(0, 30)}"`)
const units = [...document.querySelectorAll('.unit, input + .muted, select + .muted')].filter((e) => e.offsetParent && e.textContent.trim().length <= 5)
const tall = units.filter((e) => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 2.2).map((e) => e.textContent.trim())
return { win: window.innerWidth, scroll: [sc.scrollWidth, sc.clientWidth], wide, unitsChecked: units.length, tall }
