// AI-V3: Suggest mode: ask for a change, wait for the card, report it (nothing is approved here).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const before = window.__mmPreview.project.arrangement.scenes.map((s) => +s.duration.toFixed(2))
;[...document.querySelectorAll('.assistant-modes button')].find((b) => b.textContent.trim() === 'Suggest')?.click()
await wait(500)
const ta = document.querySelector('.assistant-input textarea')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'Make scene 1 five seconds longer.')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 38; i++) {
  await wait(1500)
  if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
}
return {
  thinking: !!document.querySelector('[data-testid="assistant-thinking"]'),
  before,
  after: window.__mmPreview.project.arrangement.scenes.map((s) => +s.duration.toFixed(2)),
  messages: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 300)),
  cards: [...document.querySelectorAll('[data-testid="assistant-change"]')].map((c) => ({ status: c.dataset.status, text: c.innerText.replace(/\s+/g, ' ').slice(0, 300) }))
}
