const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await sleep(2500)
const out = {}
out.dialog = (document.querySelector('[role=dialog],.modal,.dialog')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 900)
out.dialogButtons = [...document.querySelectorAll('[role=dialog] button,.modal button,.dialog button')].map((x) => x.textContent.trim())
out.header = [...document.querySelectorAll('h2,h3')].map((x) => x.textContent.trim().replace(/\s+/g, ' ')).slice(0, 6)
return out
