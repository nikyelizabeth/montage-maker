const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith('Assign shown to panels'))
out.b = !!b
if (b) { b.click(); await sleep(1000) }
const d = document.querySelector('[role=dialog],.modal,.dialog')
out.dialog = d ? d.textContent.trim().replace(/\s+/g, ' ').slice(0, 600) : null
out.buttons = d ? [...d.querySelectorAll('button')].map((x) => x.textContent.trim()) : []
return out
