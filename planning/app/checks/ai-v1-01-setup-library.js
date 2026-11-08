// Finish first-run setup with the defaults, open Library, report what the Library offers (search box, index/AI controls).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Use the defaults')?.click()
await wait(800)
const done = [...document.querySelectorAll('button')].find((b) => /^(Apply|Done|Finish|Close)/.test(b.textContent.trim()))
if (document.body.innerText.includes('Set up Montage Maker') && done) { done.click(); await wait(800) }
find('Library')?.click()
await wait(1000)
const inputs = [...document.querySelectorAll('input')].map((i) => ({ ph: i.placeholder, type: i.type })).slice(0, 10)
const btns = [...document.querySelectorAll('button')].map((b) => (b.textContent || b.title || '').trim()).filter(Boolean).slice(0, 60)
return { setupGone: !document.body.innerText.includes('Set up Montage Maker'), inputs, btns, body: document.body.innerText.slice(0, 600) }
