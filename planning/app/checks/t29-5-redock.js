// Dock the timeline back, then reload the window (picks up a new build).
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
btn('Dock back')?.click()
await new Promise((r) => setTimeout(r, 1500))
setTimeout(() => location.reload(), 100)
return { ok: true }
