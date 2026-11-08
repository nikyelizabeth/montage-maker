// AI-RELATIVE: one try of "make scene 1 five seconds longer": send, read the card text, apply, read the length, undo.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dur = () => window.__mmPreview.project.arrangement.scenes[0].duration
if (!document.querySelector('[data-testid="assistant-panel"]')) {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Assistant')?.click()
  await wait(1500)
}
const out = { before: dur(), cardsBefore: document.querySelectorAll('[data-testid="assistant-change"]').length }
const ta = document.querySelector('.assistant-input textarea')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'Make scene 1 five seconds longer.')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
;[...document.querySelectorAll('.assistant-input button')].find((b) => b.textContent.trim() === 'Send')?.click()
for (let i = 0; i < 80; i++) {
  await wait(1500)
  if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
}
const cards = [...document.querySelectorAll('[data-testid="assistant-change"]')]
const card = cards[cards.length - 1]
const msgs = [...document.querySelectorAll('.assistant-msg:not(.thinking)')]
out.lastMessage = msgs[msgs.length - 1]?.innerText.replace(/\s+/g, ' ').slice(0, 300)
out.cardText = card?.innerText.replace(/\s+/g, ' ').slice(0, 300)
out.cardCount = cards.length
if (card) {
  ;[...card.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Apply'))?.click()
  await wait(1500)
  out.afterApply = dur()
  const c2 = [...document.querySelectorAll('[data-testid="assistant-change"]')].pop()
  ;[...c2.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Undo')?.click()
  await wait(1000)
  out.afterUndo = dur()
}
return out
