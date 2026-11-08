const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const exact = (l) => [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === l)
const out = {}
for (let i = 0; i < 3; i++) { const u = document.querySelector('button[title^="Undo"]'); if (u && !u.disabled) { u.click(); await wait(400) } }
out.clips = window.__mmPreview.project.arrangement.scenes[0].panels.reduce((n, q) => n + (q.clips?.length ?? 0), 0)
if (!document.querySelector('.sb-wrap, .sb-bar')) { exact('Storyboard')?.click(); await wait(800) }
out.paneAfterOpen = document.querySelector('.region.bottom')?.getBoundingClientRect().height
exact('Outline')?.click(); await wait(800)
out.sbo = document.querySelector('.sbo')?.getBoundingClientRect().height ?? null
out.rows = document.querySelectorAll('.sbo-scene').length
// select the first scene row and duplicate it twice to get several scenes
document.querySelector('.sbo-head')?.click(); await wait(400)
for (let i = 0; i < 3; i++) { const d = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Duplicate' && !x.disabled); if (d) { d.click(); await wait(600) } else out['dup' + i] = 'no button' }
out.scenes = window.__mmPreview.project.arrangement.scenes.map((s) => s.id)
out.rows2 = document.querySelectorAll('.sbo-scene').length
out.heads = [...document.querySelectorAll('.sbo-head')].map((h) => h.textContent.trim().slice(0, 60))
return out
