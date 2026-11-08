const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (p) => [...document.querySelectorAll('button')].find((b) => p(b.textContent.trim()))
btn((t) => /Tutorial/.test(t))?.click()
await sleep(800)
const d = btn((t) => /demo/i.test(t))
if (!d) return { err: 'no demo button', text: document.body.innerText.slice(0,500) }
d.click()
for (let i=0;i<60;i++){ await sleep(1000); if (/Demo project opened|Couldn't prepare/.test(document.body.innerText)) break }
return { notice: (document.body.innerText.match(/(Demo project opened|Couldn't prepare)[^\n]*/)||[])[0] }
