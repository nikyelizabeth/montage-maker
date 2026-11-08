// T22 (after t22-03): Panel settings for panel 2 lists its own file; "Rebuild this panel now" applies it.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const proj = () => window.__mmPreview.project
const lane = (i) => proj().arrangement.scenes[0].panels[i].clips.map((c) => c.sourceId)
const p1 = JSON.stringify(lane(0))
const sec = document.querySelector('[data-section="layout"]')
if (sec?.classList.contains('closed')) sec.querySelector('.section-toggle')?.click()
await wait(300)
;[...sec.querySelectorAll('.panel-cell')][1]?.click()
await wait(300)
const list = sec.querySelector('[data-panel-media]')
if (!list) return { pass: false, why: 'no own-files list' }
list.scrollIntoView({ block: 'center' })
const items = [...list.querySelectorAll('li')].map((li) => li.querySelector('span')?.textContent.trim())
const p2before = lane(1)
;[...list.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Rebuild this panel now')?.click()
await wait(600)
const res = { items, p2before, p2after: lane(1), p1Same: JSON.stringify(lane(0)) === p1, undo: document.querySelector('button[title^="Undo"]')?.title }
res.pass = items.length === 1 && /photo1/.test(items[0]) && res.p2after.every((s) => s === 'a3') && res.p1Same && /Rebuild panel 2/.test(res.undo ?? '')
return res
