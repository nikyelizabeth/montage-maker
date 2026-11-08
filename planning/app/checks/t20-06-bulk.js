// Main list: tick the second test export, check the bulk bar, open "Delete output files of selected…" (one confirmation with count and size).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const ID = '97569d49-d013-486e-a2d7-b8bb464d4433'
btn(/^Jobs$/, document.querySelector('.jobs-views')).click()
await sleep(400)
const row = document.querySelector(`.job-row[data-job="${ID}"]`)
row.scrollIntoView()
row.querySelector('input[type=checkbox]').click()
await sleep(300)
const bar = [...document.querySelectorAll('.jobs-bulk')].map((b) => b.innerText).join(' | ')
btn(/^Delete output files of selected/).click()
await sleep(1500)
const text = document.querySelector('.modal.jobs-delete')?.innerText ?? ''
return { bar, text, selected: row.classList.contains('selected'), pass: /1 job selected/.test(bar) && row.classList.contains('selected') && /1 file \(.+\) will be moved to the Recycle Bin/.test(text) && text.includes('Montage_2026-11-01_22-35-33.mp4') }
