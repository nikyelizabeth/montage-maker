// Click the project name, type a name already used in the folder, Enter: refused with a free "Name (2)" offered.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const nameBtn = document.querySelector('.save-status .project-name')
const shown = nameBtn?.textContent
nameBtn.click()
await sleep(100)
const input = document.querySelector('.project-name-input')
const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
set.call(input, 'Taken')
input.dispatchEvent(new Event('input', { bubbles: true }))
await sleep(50)
input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
await sleep(600)
const problem = document.querySelector('.name-problem')?.textContent ?? null
const stillEditing = !!document.querySelector('.project-name-input')
const missing = await window.api.findMissing(['C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t21\\Trip.montage.json'])
return { shown, problem, stillEditing, tripStillThere: missing.length === 0, pass: shown === 'Trip' && /already in that folder/.test(problem ?? '') && /Taken \(2\)/.test(problem ?? '') && stillEditing && missing.length === 0 }
