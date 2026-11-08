// AI-GUIDED: natural request with the real model: "make it about 1 minute". Waits for the card, does not apply.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const msgs0 = document.querySelectorAll('.assistant-msg:not(.thinking)').length
const ta = document.querySelector('.assistant-input textarea')
if (!ta) return { pass: false, why: 'no panel' }
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'make it about 1 minute')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 80; i++) {
  await wait(1500)
  if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
}
const cards = [...document.querySelectorAll('[data-testid="assistant-change"]')]
const last = cards.at(-1)
return {
  newMsgs: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].slice(msgs0).map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 500)),
  cards: cards.length,
  lastStatus: last?.dataset.status,
  lengthNote: [...(last?.querySelectorAll('.assistant-note') ?? [])].map((n) => n.innerText)
}
