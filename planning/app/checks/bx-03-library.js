// BX: make sure a Library exists (Library view -> Create the Library here).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
find(/^Library$/)?.click()
await wait(1200)
const before = document.body.innerText.replace(/\s+/g, ' ').slice(0, 400)
const c = find(/^Create the Library here/)
c?.click()
await wait(3000)
return { created: !!c, before, after: document.body.innerText.replace(/\s+/g, ' ').slice(0, 400) }
