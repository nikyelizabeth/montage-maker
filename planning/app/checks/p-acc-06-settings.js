// Profile Manager: Cancel -> list -> "New accounts and Guest…" -> turn both on -> Save.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const dlg = () => document.querySelector('[aria-labelledby="pm-title"]')
const btn = (t) => [...dlg().querySelectorAll('button')].find((b) => b.innerText.trim() === t)
btn('Cancel').click()
await sleep(400)
btn('New accounts and Guest…').click()
await sleep(400)
const before = dlg().innerText.slice(0, 120)
const radios = dlg().querySelectorAll('input[type=radio]')
radios[1].click()
const guestBox = dlg().querySelector('input[type=checkbox]')
guestBox.click()
await sleep(300)
const state = { selfSignup: radios[1].checked, guest: guestBox.checked }
btn('Save').click()
await sleep(1500)
return { before, state, after: dlg()?.innerText.slice(-200) }
