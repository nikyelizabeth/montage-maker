// Lock (Ctrl+L) → unlock screen → "Sign in a different way": only the configured methods are listed (PIN, master password, recovery key).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', ctrlKey: true, bubbles: true }))
for (let i = 0; i < 20 && !document.querySelector('.lock-box'); i++) await sleep(200)
const direct = document.querySelector('.lock-box')?.dataset.unlockMethod
document.querySelector('[data-action="other-way"]').click()
await sleep(200)
const methods = [...document.querySelectorAll('.signin-methods button')].map((b) => b.dataset.method)
const labels = [...document.querySelectorAll('.signin-methods button > span:first-child')].map((s) => s.textContent)
return { direct, methods, labels, pass: direct === 'pin' && JSON.stringify(methods) === '["pin","master","recovery"]' }
