// Confirms the open dialog: the file leaves its folder (Recycle Bin), the Library item goes, and the job says its outputs were deleted.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const ID = '51ffb638-84f6-442f-87f6-c5158659c7c4'
const file = 'C:\\Users\\nickh\\AppData\\Local\\Temp\\mm-c\\t16-2\\out\\Montage_2026-11-01_22-35-19.mp4'
btn(/^Move to Recycle Bin$/, document.querySelector('.modal.jobs-delete')).click()
for (let i = 0; i < 20 && document.querySelector('.modal.jobs-delete'); i++) await sleep(300)
await sleep(600)
const gone = (await window.api.findMissing([file])).length === 1
const message = document.querySelector('.jobs-message')?.textContent
const job = (await window.api.jobs.list()).find((j) => j.id === ID)
const rowText = document.querySelector(`.job-row[data-job="${ID}"]`)?.innerText ?? ''
return {
  gone,
  message,
  outputsDeletedAt: job.outputsDeletedAt,
  outputs: job.outputs,
  noPlay: !/Play /.test(rowText),
  pass: gone && /1 file moved to the Recycle Bin · 1 item removed from the Library/.test(message ?? '') && !!job.outputsDeletedAt && job.outputs.length === 0 && /Output files deleted/.test(rowText)
}
