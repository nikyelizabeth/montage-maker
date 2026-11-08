const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const b = [...document.querySelectorAll('[role=dialog] button,.modal button,.dialog button')].find((x) => x.textContent.startsWith('Leave them where they are'))
b.click()
await sleep(6000)
out.dialog = (document.querySelector('[role=dialog],.modal,.dialog')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 400)
out.header = [...document.querySelectorAll('h2,h3')].map((x) => x.textContent.trim().replace(/\s+/g, ' ')).slice(0, 6)
out.selects = [...document.querySelectorAll('select')].map((s) => ({ title: s.title, opts: [...s.options].map((o) => o.value + '=' + o.text) }))
return out
