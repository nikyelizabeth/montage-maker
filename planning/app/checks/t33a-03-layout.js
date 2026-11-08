const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const l = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === '2×2')
out.l = !!l
if (l) { l.click(); await sleep(1500) }
for (const lab of ['Add intro', 'Add outro']) { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(lab)); out[lab] = !!b; if (b) { b.click(); await sleep(800) } }
const p = window.__mmPreview.project
out.keys = Object.keys(p)
out.arr = JSON.stringify(p.arrangement).slice(0, 1200)
out.dialogs = [...document.querySelectorAll('[role=dialog],.modal')].map((d) => d.textContent.trim().replace(/\s+/g, ' ').slice(0, 300))
return out
