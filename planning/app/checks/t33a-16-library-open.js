const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tab = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Library')
tab.click()
await sleep(2500)
const out = {}
out.buttons = [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 60)
out.selects = [...document.querySelectorAll('select')].map((s) => [...s.options].map((o) => o.value).join('|'))
out.text = document.body.innerText.replace(/\n+/g, ' | ').slice(0, 800)
return out
