// AI-GUIDED-total: ask in the assistant (text in window.__ask is set by replacing the string below), wait for the card.
const text = 'make it 30 seconds shorter'
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
if (!document.querySelector('.assistant-input textarea')) {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Assistant')?.click()
  await wait(800)
}
const ta = document.querySelector('.assistant-input textarea')
if (!ta) return { pass: false, why: 'no panel' }
const nCards = document.querySelectorAll('[data-testid="assistant-change"]').length
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, text)
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 80; i++) {
  await wait(1500)
  if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
}
const cards = [...document.querySelectorAll('[data-testid="assistant-change"]')]
const last = cards.at(-1)
const msgs = [...document.querySelectorAll('.assistant-msg:not(.thinking)')]
return {
  newCard: cards.length > nCards,
  lastMsg: msgs.at(-1)?.innerText.replace(/\s+/g, ' ').slice(0, 700),
  options: [...(last?.querySelectorAll('[data-testid="assistant-options"] label') ?? [])].map((l) => [l.innerText.trim(), l.querySelector('input').checked]),
  notes: [...(last?.querySelectorAll('.assistant-note') ?? [])].map((n) => n.innerText),
  dur: window.__mmPreview?.project?.arrangement?.duration
}
