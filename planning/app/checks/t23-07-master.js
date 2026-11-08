// From the method list: Master password → its labelled field; a wrong one is refused, the right one unlocks and asks for a new PIN/password (existing behaviour).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
document.querySelector('.signin-methods button[data-method="master"]').click()
await sleep(200)
const box = document.querySelector('.lock-box')
const method = box.dataset.unlockMethod
const ask = box.querySelector('.lock-ask')?.textContent
const input = box.querySelector('input[aria-label="Master password"]')
setVal(input, 'nope-nope')
input.form.requestSubmit()
await sleep(1500)
const wrong = box.querySelector('.lock-error')?.textContent ?? ''
setVal(input, 'master-pass-1')
input.form.requestSubmit()
await sleep(1500)
const s = await window.api.security.get()
return { method, ask, wrong, unlocked: !s.locked, needsNewSecret: s.needsNewSecret, pass: method === 'master' && ask === 'Enter your master password' && /Wrong master password/.test(wrong) && !s.locked && s.needsNewSecret === true }
