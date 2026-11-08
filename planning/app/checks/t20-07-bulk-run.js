// Confirms the bulk delete; then Archive all finished asks once with the count and empties the main list of ended jobs.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const ID = '97569d49-d013-486e-a2d7-b8bb464d4433'
const file = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\out\\Montage_2026-11-01_22-35-33.mp4'
btn(/^Move to Recycle Bin$/, document.querySelector('.modal.jobs-delete')).click()
for (let i = 0; i < 20 && document.querySelector('.modal.jobs-delete'); i++) await sleep(300)
await sleep(600)
const gone = (await window.api.findMissing([file])).length === 1
const message = document.querySelector('.jobs-message')?.textContent
const job = (await window.api.jobs.list()).find((j) => j.id === ID)
const selectionCleared = !document.querySelector('.job-row.selected')
// Archive all finished: one confirmation with the count.
btn(/^Archive all finished$/).click()
await sleep(300)
const ask = document.querySelector('.modal.jobs-confirm')?.innerText ?? ''
btn(/^Archive all$/, document.querySelector('.modal.jobs-confirm')).click()
await sleep(800)
const listLeft = document.querySelectorAll('.jobs-list .job-row').length
const archLabel = btn(/^Archive \(/, document.querySelector('.jobs-views')).textContent
return { gone, message, outputsDeletedAt: job.outputsDeletedAt, selectionCleared, ask, listLeft, archLabel, pass: gone && /1 file moved to the Recycle Bin/.test(message ?? '') && !!job.outputsDeletedAt && selectionCleared && /Move 51 finished, failed or cancelled jobs/.test(ask) && listLeft === 0 && archLabel === 'Archive (52)' }
