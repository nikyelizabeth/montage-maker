const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(l))
const out = { before: document.querySelector('.region.bottom')?.getBoundingClientRect().height }
out.sb = !!find('Storyboard'); find('Storyboard')?.click(); await wait(800)
find('Outline')?.click(); await wait(800)
out.pane = document.querySelector('.region.bottom')?.getBoundingClientRect().height
out.sbo = document.querySelector('.sbo')?.getBoundingClientRect().height ?? null
out.rows = document.querySelectorAll('.sbo-scene').length
out.sbButtons = [...document.querySelectorAll('.sb-bar button, .tl-toolbar button')].map((b) => b.textContent.trim()).filter(Boolean)
out.text = document.querySelector('.sbo')?.textContent.slice(0, 300)
const tb = document.querySelector('.tl-toolbar')?.getBoundingClientRect()
out.toolbarH = tb?.height
return out
