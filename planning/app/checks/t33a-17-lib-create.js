const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Create the Library here')
b.click()
await sleep(3000)
const out = {}
out.buttons = [...document.querySelectorAll('button')].map((x) => x.textContent.trim()).filter(Boolean).slice(0, 70)
out.dialog = (document.querySelector('[role=dialog],.modal,.dialog')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 500)
out.text = document.body.innerText.replace(/\n+/g, ' | ').slice(0, 700)
return out
