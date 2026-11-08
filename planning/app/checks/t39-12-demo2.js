const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button,a,[role=menuitem],[role=button]')].find((x) => x.innerText.trim().toLowerCase().includes(t) && !x.disabled)
const out = {}
document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
await sleep(300)
find('tutorial')?.click()
await sleep(700)
out.items = [...document.querySelectorAll('button')].map((x) => x.innerText.trim().slice(0, 40)).filter((t) => /demo|tour|guide|sample/i.test(t))
const d = find('demo')
out.clicked = !!d
d?.click()
await sleep(15000)
out.media = document.body.innerText.match(/\d+ items?/g)?.slice(0, 3)
return out
