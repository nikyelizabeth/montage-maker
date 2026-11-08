const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(l))
const out = {}
out.adv = !!find('Advanced'); find('Advanced')?.click(); await wait(1200)
out.intro = !!find('Add intro'); find('Add intro')?.click(); await wait(700)
out.outro = !!find('Add outro'); find('Add outro')?.click(); await wait(700)
out.addScene = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter((t) => /scene|break|card|intro|outro|panel/i.test(t))
const p = window.__mmPreview.project
out.scenes = p.arrangement.scenes.map((s) => ({ id: s.id, card: !!s.card, panels: s.panels.length }))
out.pane = document.querySelector('.region.bottom')?.getBoundingClientRect().height ?? null
return out
