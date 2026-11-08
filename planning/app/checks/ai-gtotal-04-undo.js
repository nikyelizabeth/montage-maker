// AI-GUIDED-total: click Undo on the last card, report the duration.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dur = () => window.__mmPreview?.project?.arrangement?.duration
const before = dur()
const card = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
;[...card.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Undo')?.click()
await wait(2000)
const last = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
return { before, after: dur(), status: last?.dataset.status, scenes: window.__mmPreview?.project?.arrangement?.scenes?.length }
