// AI-V3: install error hooks, open the panel, send an Ask question, and report what happened.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
window.__errs = []
window.addEventListener('error', (e) => window.__errs.push('error: ' + e.message + ' @' + (e.error?.stack ?? '').slice(0, 400)))
window.addEventListener('unhandledrejection', (e) => window.__errs.push('rejection: ' + String(e.reason?.stack ?? e.reason).slice(0, 400)))
const oe = console.error
console.error = (...a) => { window.__errs.push('console: ' + a.map(String).join(' ').slice(0, 600)); oe(...a) }
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Montage')?.click()
await wait(800)
if (!document.querySelector('[data-testid="assistant-panel"]')) {
  document.querySelector('[data-testid="assistant-btn"]')?.click()
  await wait(1200)
}
const ta = document.querySelector('.assistant-input textarea')
if (!ta) return { why: 'no textarea', buttons: [...document.querySelectorAll('button')].slice(0, 12).map((b) => b.textContent.trim()) }
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'How do I export my montage?')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 40; i++) {
  await wait(1500)
  if (!document.querySelector('[data-testid="assistant-thinking"]') && i > 1) break
  if (document.body.innerText.length === 0) break
}
return { bodyLen: document.body.innerText.length, errs: window.__errs, msgs: [...document.querySelectorAll('.assistant-msg')].map((m) => m.innerText.slice(0, 400)) }
