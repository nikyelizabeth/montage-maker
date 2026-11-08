// Esc leaves the editor with the name unchanged; F2 with focus in the top bar opens it again.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let input = document.querySelector('.project-name-input')
if (!input) {
  document.querySelector('.save-status .project-name').click()
  await sleep(100)
  input = document.querySelector('.project-name-input')
}
input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await sleep(200)
const afterEsc = { editing: !!document.querySelector('.project-name-input'), shown: document.querySelector('.save-status .project-name')?.textContent }
// F2 while a top-bar button has focus.
const tab = [...document.querySelectorAll('.view-tabs button')].find((b) => b.textContent.startsWith('Montage'))
tab.focus()
tab.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true }))
await sleep(150)
const f2 = document.querySelector('.project-name-input')
const f2Value = f2?.value ?? null
const focused = document.activeElement === f2
f2?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
await sleep(150)
const files = await window.api.findMissing(['C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t21\\Trip.montage.json'])
return { afterEsc, f2Value, focused, tripThere: files.length === 0, pass: !afterEsc.editing && afterEsc.shown === 'Trip' && f2Value === 'Trip' && focused && files.length === 0 }
