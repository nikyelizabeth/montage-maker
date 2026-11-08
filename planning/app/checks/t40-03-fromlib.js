// T40: dismiss the first-run wizard, open "From Library..." and report the dialog.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Finish later')?.click()
await wait(800)
btn('From Library')?.click()
await wait(1200)
const dlg = document.querySelector('[role=dialog]')
return { dlg: dlg?.innerText.slice(0, 600), buttons: [...(dlg ?? document).querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean).slice(0, 40), cards: (dlg ?? document).querySelectorAll('.card').length }
