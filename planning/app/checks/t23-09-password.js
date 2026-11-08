// New PIN after the recovery key, then switch the primary method to a password. Lock: the unlock screen asks for the
// password (labelled), "Sign in a different way" lists Password, Master password, Recovery key; the password unlocks.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const a = document.querySelector('input[aria-label="New PIN"]')
const b = document.querySelector('input[aria-label="Confirm new PIN"]')
setVal(a, '1234'); setVal(b, '1234')
a.form.requestSubmit()
await sleep(1200)
const toPw = await window.api.security.setPrimary('1234', 'password', 'pass-word-9')
await window.api.security.lock()
for (let i = 0; i < 20 && !document.querySelector('.lock-box'); i++) await sleep(200)
const box = document.querySelector('.lock-box')
const method = box.dataset.unlockMethod
const ask = box.querySelector('.primary-unlock p')?.textContent
document.querySelector('[data-action="other-way"]').click()
await sleep(200)
const methods = [...document.querySelectorAll('.signin-methods button')].map((x) => x.dataset.method)
document.querySelector('.signin-methods button[data-method="password"]').click()
await sleep(200)
const pw = document.querySelector('.lock-box input[type="password"]')
setVal(pw, 'pass-word-9')
pw.form.requestSubmit()
await sleep(1500)
const s = await window.api.security.get()
return { toPw: toPw.ok, method, ask, methods, unlocked: !s.locked, needsNewSecret: s.needsNewSecret,
  pass: toPw.ok && method === 'password' && ask === 'Enter your password' && JSON.stringify(methods) === '["password","master","recovery"]' && !s.locked && !s.needsNewSecret }
