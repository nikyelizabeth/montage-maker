// Profile dialog in legacy mode: no Manager/Sign-out, and "Set up profiles…" works on isolated data.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
const before = { title: document.title, buttons: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(0, 30) }
for (const t of ['Skip', 'No protection', 'Continue', 'Done']) { const b = btn(t); if (b) { b.click(); await wait(300) } }
btn('⋯')?.click(); await wait(400)
const item = [...document.querySelectorAll('button, [role=menuitem]')].find((b) => b.textContent.trim().startsWith('Profile'))
if (item) { item.click(); await wait(500) }
const dlg = document.querySelector('#profile-title')
const names = [...document.querySelectorAll('.hint button')].map((b) => b.textContent.trim())
let note = null
if (btn('Set up profiles')) { btn('Set up profiles').click(); await wait(2500); note = document.querySelector('.hint p')?.textContent ?? null }
return { before, dialogOpen: !!dlg, names, note }
