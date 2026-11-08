// T40: close the Done dialog, open the protected folder in the Library UI and report its state.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === t)
btn('Close')?.click()
btn('Keep changes')?.click()
await wait(600)
const snap = await window.api.library.snapshot()
const out = { lockedApi: snap.locked.length }
const f = [...document.querySelectorAll('button, div, span')].find((e) => e.children.length < 4 && e.innerText?.trim().endsWith('Secret folder') && e.innerText.trim().length < 20)
out.found = !!f
f?.click()
await wait(1500)
out.text = document.body.innerText.slice(document.body.innerText.indexOf('All media'), document.body.innerText.indexOf('All media') + 900)
out.dialog = (document.querySelector('[role=dialog]')?.innerText ?? '').slice(0, 300)
return out
