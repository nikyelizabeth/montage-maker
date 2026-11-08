// AI-SUG: Suggest "make scene 1 longer", Apply all, check durations, undo once, check restored.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim() === t)
const dur = () => window.__mmPreview.project.arrangement.scenes.map((s) => +s.duration.toFixed(2))
const out = { before: dur() }
btn('.assistant-modes button', 'Suggest')?.click()
btn('.tutorial-head button', 'New chat')?.click()
await wait(300)
const ta = document.querySelector('.assistant-input textarea')
Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, 'Make scene 1 longer.')
ta.dispatchEvent(new Event('input', { bubbles: true }))
await wait(300)
btn('.assistant-input button', 'Send')?.click()
for (let i = 0; i < 80; i++) { await wait(1500); if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break }
const cards = [...document.querySelectorAll('[data-testid="assistant-change"]')]
const c = cards[cards.length - 1]
;[...c.querySelectorAll('button')].find((b) => /^Apply/.test(b.textContent.trim()))?.click()
await wait(1200)
out.applied = dur()
out.status = [...document.querySelectorAll('[data-testid="assistant-change"]')].pop()?.dataset.status
const u = document.querySelector('button[title^="Undo"]')
out.undoTitle = u?.title
u?.click()
await wait(600)
out.afterUndo = dur()
out.undoNext = document.querySelector('button[title^="Undo"]')?.disabled ?? 'none'
return out
