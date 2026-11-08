// D5: Outline rows, expand a scene, select, Duplicate (op only: is there a button in the Outline?), mode persists.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (label, root = document) => [...root.querySelectorAll('button')].find((x) => x.textContent.trim().replace(/\s+/g, ' ').startsWith(label))
const ids = () => window.__mmPreview.project.arrangement.scenes.map((s) => s.id)
const out = {}
const sbo = document.querySelector('.sbo')
out.hasOutline = !!sbo
out.sceneRows = document.querySelectorAll('.sbo-scene').length
out.expandedBefore = document.querySelectorAll('.sbo-sec').length
const arrow = document.querySelector('.sbo-scene .sbo-arrow-btn')
arrow?.click()
await sleep(500)
out.expandedAfter = document.querySelectorAll('.sbo-sec').length
out.secText = [...document.querySelectorAll('.sbo-sec')].map((e) => e.textContent.trim().slice(0, 50))
out.warn = [...document.querySelectorAll('.sbo-warn')].map((e) => e.textContent.trim())
// select the second scene by clicking its title
const titles = [...document.querySelectorAll('.sbo-title')]
titles[1]?.click()
await sleep(500)
out.selectedClass = [...document.querySelectorAll('.sbo-scene')].map((e) => e.className)
out.playhead = document.body.textContent.match(/\d:\d\d\.\d\d \/ \d:\d\d\.\d\d/)?.[0] ?? null
// Duplicate buttons
out.dupButtons = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === 'Duplicate').length
out.idsBefore = ids()
return out
