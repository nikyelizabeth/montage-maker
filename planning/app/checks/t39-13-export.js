const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const top = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Export' && !b.disabled)
top?.click()
await sleep(1500)
out.buttons = [...document.querySelectorAll('[role=dialog] button, .modal button')].map((b) => b.innerText.trim().slice(0, 40))
out.dialog = (document.querySelector('[role=dialog]')?.innerText ?? '').slice(0, 600)
return out
