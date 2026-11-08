// AI-SUG: Edit mode. Safe change auto-applies; destructive one waits for the click (main mints only on that click).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim() === t)
const dur = () => window.__mmPreview.project.arrangement.scenes.map((s) => +s.duration.toFixed(2))
const out = {}
btn('.assistant-modes button', 'Edit')?.click()
await wait(400)
btn('.assistant-banner button', 'Switch on Edit')?.click()
await wait(500)
out.mode = [...document.querySelectorAll('.assistant-modes button')].map((b) => `${b.textContent.trim()}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`).join(',')
async function ask(q) {
  btn('.tutorial-head button', 'New chat')?.click()
  await wait(300)
  const ta = document.querySelector('.assistant-input textarea')
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, q)
  ta.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
  btn('.assistant-input button', 'Send')?.click()
  for (let i = 0; i < 80; i++) { await wait(1500); if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break }
  await wait(800)
  const cards = [...document.querySelectorAll('[data-testid="assistant-change"]')]
  return cards[cards.length - 1]
}
out.before = dur()
let c = await ask('Make scene 1 longer.')
out.safe = { status: c?.dataset.status, durations: dur() }
document.querySelector('button[title^="Undo"]')?.click()
await wait(500)
out.safeUndone = dur()
c = await ask('Remove the last scene.')
out.destructive = { status: c?.dataset.status, durations: dur(), text: c?.innerText.replace(/\s+/g, ' ').slice(0, 160) }
;[...(c?.querySelectorAll('button') ?? [])].find((b) => /^Apply/.test(b.textContent.trim()))?.click()
await wait(1200)
out.afterApply = { status: [...document.querySelectorAll('[data-testid="assistant-change"]')].pop()?.dataset.status, durations: dur() }
document.querySelector('button[title^="Undo"]')?.click()
await wait(600)
out.afterUndo = dur()
return out
