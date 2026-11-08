// V2: type a meaning query in the Library search box; the results list shows "Similar items".
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
for (let i = 0; i < 3; i++) { btn(/^(Done|Close)$/)?.click(); await wait(200) }
btn(/^Library$/)?.click()
await wait(1000)
btn(/^All media/)?.click()
await wait(500)
const search = document.querySelector('input[type=search]')
Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, 'beach')
search.dispatchEvent(new Event('input', { bubbles: true }))
await wait(2500)
const txt = document.body.innerText
const i = txt.indexOf('Similar items')
return { hasHeader: i >= 0, around: i >= 0 ? txt.slice(Math.max(0, i - 60), i + 260) : txt.slice(0, 300), cards: document.querySelectorAll('.card').length }
