const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (s) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === s)
const out = {}
const fin = btn('Finish later') || btn('Use the defaults')
out.dismissed = !!fin
fin?.click()
await wait(1500)
for (let i = 0; i < 2; i++) { btn('+ Add panel')?.click(); await wait(500) }
const p = window.__mmPreview.project
out.panels = p.arrangement.scenes[0].panels.length
out.dialogGone = !document.body.innerText.includes('Set up Montage Maker')
out.canvases = [...document.querySelectorAll('canvas.tl-canvas')].map((c) => { const r = c.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round) })
out.win = [innerWidth, innerHeight]
return out
