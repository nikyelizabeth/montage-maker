// AI-V3: add the Library items to the project through "From Library…".
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = (t, root = document) => [...root.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(t))
b('Montage')?.click()
await wait(800)
b('From Library')?.click()
await wait(1200)
const dlg = document.querySelector('[role=dialog]')
const out = { dialog: !!dlg, buttons: [...(dlg?.querySelectorAll('button') ?? [])].map((x) => x.textContent.trim()).slice(0, 20), checks: dlg?.querySelectorAll('input[type=checkbox]').length }
return out
