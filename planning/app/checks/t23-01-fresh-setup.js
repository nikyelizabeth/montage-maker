// Fresh install: setup opens with the name on its first page; Next refuses an empty name, then saves a typed one.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
for (let i = 0; i < 40 && !document.querySelector('.setup-wizard'); i++) await sleep(250)
const wizard = !!document.querySelector('.setup-wizard')
const homeShown = !!document.querySelector('.home-page')
const input = document.querySelector('.setup-wizard input[aria-label="Your name"]')
if (!input) return { pass: false, wizard, homeShown, why: 'no name field' }
const next = [...document.querySelectorAll('.setup-wizard button')].find((b) => b.textContent.trim() === 'Next')
next.click()
await sleep(300)
const stillWelcome = !!document.querySelector('.setup-wizard input[aria-label="Your name"]')
const errorShown = document.querySelector('.display-name-field .hint.error')?.textContent ?? null
const before = await window.api.profile.get()
setVal(input, '  Sam   Tester  ')
await sleep(100)
next.click()
await sleep(600)
const after = await window.api.profile.get()
const movedOn = !document.querySelector('.setup-wizard input[aria-label="Your name"]')
// Back to the first page so the screenshot shows the name field filled in.
;[...document.querySelectorAll('.setup-wizard button')].find((b) => b.textContent.trim() === 'Back')?.click()
await sleep(300)
return { wizard, homeShown, stillWelcome, errorShown, before, after, movedOn, pass: wizard && !homeShown && stillWelcome && !!errorShown && before.displayName === null && after.displayName === 'Sam Tester' && movedOn }
