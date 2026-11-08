const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Automatic')?.click()
await wait(1500)
const e = window.__mmPreview
return { scenes: e.project.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, dur: s.duration, panels: s.panels.length })), auto: e.project.arrangement.mode, btns: [...document.querySelectorAll('button')].map((b) => b.textContent.trim()).filter(Boolean).slice(14, 70) }
