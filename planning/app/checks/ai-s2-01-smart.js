// S2: Smart collections section (starter menu, add "Dark", open it), Suggestions dialog empty state, auto-sort switch in Storage.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const sideHead = [...document.querySelectorAll('.lib-side-head')].find((h) => h.textContent.includes('Smart collections'))
out.sectionShown = !!sideHead
const addBtn = sideHead && [...sideHead.querySelectorAll('button')].find((b) => b.textContent.includes('+ Add'))
addBtn?.click()
await wait(400)
out.starters = [...document.querySelectorAll('.menu .menu-label')].map((e) => e.textContent.trim())
const dark = [...document.querySelectorAll('.menu .menu-label')].find((e) => e.textContent.trim() === 'Dark')
dark?.click()
await wait(1000)
const row = [...document.querySelectorAll('.lib-place')].find((b) => b.textContent.trim().startsWith('Dark'))
out.savedRow = !!row
row?.click()
await wait(800)
out.heading = document.querySelector('.lib-head h2')?.textContent.trim()
const sug = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Suggestions…')
sug?.click()
await wait(800)
out.dialog = document.querySelector('[aria-labelledby="sug-title"]')?.innerText.slice(0, 400) ?? null
return out
