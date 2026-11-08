const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Create the Library here')?.click()
await wait(2000)
find('Continue')?.click()
await wait(1000)
const inputs = [...document.querySelectorAll('input,select')].map((i) => ({ ph: i.placeholder, type: i.type, title: i.title })).slice(0, 12)
const btns = [...document.querySelectorAll('button')].map((b) => (b.textContent || b.title || '').trim()).filter(Boolean).slice(0, 70)
return { inputs, btns, body: document.body.innerText.slice(0, 900) }
