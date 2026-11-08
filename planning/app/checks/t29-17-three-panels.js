const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const eng = () => window.__mmPreview
const btn = (s) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === s)
btn('Use the defaults')?.click()
await wait(1500)
btn('+ Add panel')?.click(); await wait(500)
btn('+ Add panel')?.click(); await wait(500)
const p = eng().project
return { scene0: p.arrangement.scenes[0].panels.length, layout: p.render.layout, dialogGone: !document.body.innerText.includes('Set up Montage Maker'), tlText: [...document.querySelectorAll('canvas.tl-canvas')].length }
