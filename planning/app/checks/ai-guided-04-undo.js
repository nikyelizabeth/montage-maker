// AI-GUIDED: one Undo on the applied guided card must take back the whole montage.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dur = () => window.__mmPreview?.project?.arrangement?.duration
const scenes = () => window.__mmPreview?.project?.arrangement?.scenes?.length
const before = { dur: dur(), scenes: scenes() }
const last = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
;[...last.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Undo')?.click()
await wait(1500)
return { before, after: { dur: dur(), scenes: scenes() }, status: [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)?.dataset.status }
