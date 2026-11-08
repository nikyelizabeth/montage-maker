const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t || b.getAttribute('aria-label') === t)
const out = { before: document.title }
const adv = btn('Advanced') ?? [...document.querySelectorAll('button,[role=tab],label')].find((b) => /^Advanced/.test(b.textContent.trim()))
if (adv) { adv.click(); await sleep(800) }
out.popBtn = !!document.querySelector('[aria-label="Show Timeline in its own window"]')
document.querySelector('[aria-label="Show Timeline in its own window"]')?.click()
await sleep(2500)
out.placeholder = /Shown in a separate window/.test(document.body.innerText)
return out
