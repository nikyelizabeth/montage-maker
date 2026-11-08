// T40: show the Library tab (thumbnails) and report visible card/thumbnail counts.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Library')
tab?.click()
await wait(2500)
const imgs = [...document.querySelectorAll('.card img, .card canvas')]
return { cards: document.querySelectorAll('.card').length, imgs: imgs.length, loaded: imgs.filter((i) => i.tagName !== 'IMG' || (i.complete && i.naturalWidth > 0)).length, head: document.body.innerText.slice(0, 300) }
