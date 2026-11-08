// Undo removes the inserted card; the montage scene is back with no background items (base colour).
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
const undo = document.querySelector('button[title^="Undo"]')
const label = undo?.title ?? null
undo?.click()
await wait(800)
e.pause()
e.seek(1)
await wait(700)
const a = e.project.arrangement
return { label, scenes: a.scenes.map((s) => ({ id: s.id, card: !!s.card, bg: s.bg ?? null })), pass: a.scenes.length === 1 && !a.scenes[0].card && !a.scenes[0].bg }
