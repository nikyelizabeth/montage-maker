// Opens "Delete output files…" on the archived job that was also added to the Library; the dialog lists the file, its size and the Library item.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const ID = '51ffb638-84f6-442f-87f6-c5158659c7c4'
btn(/^Archive \(/, document.querySelector('.jobs-views')).click()
await sleep(400)
const row = document.querySelector(`.job-row[data-job="${ID}"]`)
const out = (await window.api.jobs.list()).find((j) => j.id === ID).outputs
const presentBefore = (await window.api.findMissing(out)).length === 0
btn(/^Delete output files/, row).click()
await sleep(1500)
const dlg = document.querySelector('.modal.jobs-delete')
const text = dlg?.innerText ?? ''
return { presentBefore, out, text, pass: presentBefore && /1 file \(.+\) will be moved to the Recycle Bin/.test(text) && text.includes(out[0]) && /1 Library item/.test(text) && !!btn(/^Move to Recycle Bin$/, dlg) }
