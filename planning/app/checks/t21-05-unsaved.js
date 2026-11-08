// New project (unsaved): renaming only changes its shown/suggested name; no file is written.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const menuBtn = [...document.querySelectorAll('.topbar button')].find((b) => b.textContent.startsWith('Project'))
menuBtn.click()
await sleep(200)
;[...document.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.startsWith('New project')).click()
await sleep(500)
// A "protect new projects" or unsaved prompt would block; close any open dialog with Esc.
const before = document.querySelector('.save-status .project-name')?.textContent
document.querySelector('.save-status .project-name').click()
await sleep(150)
const input = document.querySelector('.project-name-input')
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
set.call(input, 'Draft idea')
input.dispatchEvent(new Event('input', { bubbles: true }))
input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
await sleep(400)
const after = document.querySelector('.save-status .project-name')?.textContent
const tip = document.querySelector('.save-status .project-name')?.title
const missing = await window.api.findMissing(['C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t21\\Draft idea.montage.json'])
return { before, after, tip, noFile: missing.length === 1, pass: before === 'Untitled' && after === 'Draft idea' && missing.length === 1 }
