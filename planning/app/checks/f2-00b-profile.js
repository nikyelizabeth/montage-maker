const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const el = [...document.querySelectorAll('[title]')].find((x) => /Open Montage Maker as/.test(x.getAttribute('title') || ''))
el?.click()
await wait(2500)
return { clicked: !!el, tag: el?.tagName ?? null, stillThere: !![...document.querySelectorAll('[title]')].find((x) => /Open Montage Maker as/.test(x.getAttribute('title') || '')) }
