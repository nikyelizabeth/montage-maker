// Puts the shared test data back to no app lock, and turns on "Open automatically" so later checks start in the app.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
document.querySelector('.home-tile').click()
await sleep(300)
const pw = document.querySelector('.lock-box input[type="password"]')
setVal(pw, 'pass-word-9')
pw.form.requestSubmit()
await sleep(1500)
const off = await window.api.security.setPrimary('pass-word-9', 'off', '')
const s = await window.api.security.get()
const p = await window.api.profile.set({ autoOpen: true })
return { off: off.ok, mode: s.mode, profile: p, pass: off.ok && s.mode === 'off' && p.autoOpen }
