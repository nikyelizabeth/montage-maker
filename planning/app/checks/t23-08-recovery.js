// After the master password: choose a new PIN (1234) on the reset screen. Then lock → Sign in a different way →
// Recovery key: paste the saved key → unlocked, and the reset screen asks for a new PIN/password (existing behaviour).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const reset = async () => {
  const a = document.querySelector('input[aria-label="New PIN"]')
  const b = document.querySelector('input[aria-label="Confirm new PIN"]')
  if (!a || !b) return false
  setVal(a, '1234'); setVal(b, '1234')
  await sleep(100)
  a.form.requestSubmit()
  await sleep(1200)
  return !(await window.api.security.get()).needsNewSecret
}
const firstReset = await reset()
await window.api.security.lock()
for (let i = 0; i < 20 && !document.querySelector('[data-action="other-way"]'); i++) await sleep(200)
document.querySelector('[data-action="other-way"]').click()
await sleep(200)
document.querySelector('.signin-methods button[data-method="recovery"]').click()
await sleep(200)
const box = document.querySelector('.lock-box')
const method = box.dataset.unlockMethod
const ask = box.querySelector('.lock-ask')?.textContent ?? ''
const input = box.querySelector('input[aria-label="App recovery key"]')
setVal(input, localStorage.getItem('t23-rk'))
input.form.requestSubmit()
await sleep(2000)
const s = await window.api.security.get()
const resetShown = !!document.querySelector('input[aria-label="New PIN"]')
return { firstReset, method, ask, unlocked: !s.locked, needsNewSecret: s.needsNewSecret, resetShown,
  pass: firstReset && method === 'recovery' && /Enter your recovery key/.test(ask) && !s.locked && s.needsNewSecret && resetShown }
