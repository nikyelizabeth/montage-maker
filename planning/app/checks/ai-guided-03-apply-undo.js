// AI-GUIDED: approve the pending guided card and record the real length added.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dur = () => window.__mmPreview?.project?.arrangement?.duration
const scenes = () => window.__mmPreview?.project?.arrangement?.scenes?.length
const before = { dur: dur(), scenes: scenes() }
const card = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
;[...card.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Apply'))?.click()
await wait(3000)
const last = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
return { before, after: { dur: dur(), scenes: scenes() }, status: last?.dataset.status, error: last?.querySelector('.assistant-change-error')?.innerText ?? null, addedSeconds: dur() - before.dur, undoBtn: !![...last.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Undo') }
