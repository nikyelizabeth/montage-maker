// After the QA fixes: delete job A's outputs through its row (its own Library item goes, file to the Recycle Bin); a repeat plan for it is empty.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const A = '2b0abf05-b9b2-44ff-bad9-dd413b51c5aa'
const close = document.querySelector('.modal') && btn(/^Close$/, document.querySelector('.modal'))
if (close) close.click()
btn(/^Jobs$/, document.querySelector('header') ?? document).click()
await sleep(600)
btn(/^Jobs$/, document.querySelector('.jobs-views')).click()
await sleep(300)
const row = document.querySelector(`.job-row[data-job="${A}"]`)
const file = (await window.api.jobs.list()).find((j) => j.id === A).outputs[0]
btn(/^Delete output files/, row).click()
await sleep(1500)
const text = document.querySelector('.modal.jobs-delete')?.innerText ?? ''
btn(/^Move to Recycle Bin$/, document.querySelector('.modal.jobs-delete')).click()
for (let i = 0; i < 20 && document.querySelector('.modal.jobs-delete'); i++) await sleep(300)
await sleep(500)
const message = document.querySelector('.jobs-message')?.textContent
const gone = (await window.api.findMissing([file])).length === 1
const again = await window.api.jobs.deletePlan([A])
return { text, message, gone, again: { files: again.files.length, library: again.library.length, missing: again.missing.length }, pass: /1 Library item/.test(text) && /1 file moved to the Recycle Bin · 1 item removed from the Library/.test(message ?? '') && gone && again.files.length + again.library.length + again.missing.length === 0 }
