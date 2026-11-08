const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Create the Library here')?.click()
await wait(2500)
return { body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 500) }
