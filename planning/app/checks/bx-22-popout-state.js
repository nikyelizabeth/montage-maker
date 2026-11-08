const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const find = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
find('Browser')?.click()
await wait(800)
const had = !!find('Pop out')
const d = await window.api.workspace.state?.()
const r = await window.api.workspace.popOut('browser')
await wait(2500)
return { had, d, r, text: document.body.innerText.replace(/\s+/g, ' ').slice(0, 300) }
