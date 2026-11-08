// AI-ONECHAT: Approve the card (scene 1 must change), then Undo (must come back).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const scenes = () => window.__mmPreview.project.arrangement.scenes.map((s) => `${s.id} ${s.duration.toFixed(2)}`)
const card = () => document.querySelector('[data-testid="assistant-change"]')
const out = { before: scenes() }
;[...card().querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Apply'))?.click()
await wait(1500)
out.applied = { status: card()?.dataset.status, scenes: scenes() }
window.__onechatShot = true
;[...card().querySelectorAll('button')].find((b) => b.textContent.trim() === 'Undo')?.click()
await wait(1000)
out.undone = { status: card()?.dataset.status, scenes: scenes() }
return out
