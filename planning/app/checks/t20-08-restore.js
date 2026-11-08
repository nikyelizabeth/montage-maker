// After a restart: the Archive still holds the archived jobs (and the deleted-outputs note). Select all in the Archive → Restore selected (one confirmation) puts them back.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const close = document.querySelector('.modal') && btn(/^Close$/, document.querySelector('.modal'))
if (close) close.click()
btn(/^Jobs$/, document.querySelector('header') ?? document).click()
await sleep(600)
const jobs = await window.api.jobs.list()
const persisted = jobs.filter((j) => j.archivedAt).length
const deletedNote = !!jobs.find((j) => j.id === '51ffb638-84f6-442f-87f6-c5158659c7c4')?.outputsDeletedAt
btn(/^Archive \(/, document.querySelector('.jobs-views')).click()
await sleep(400)
const all = [...document.querySelectorAll('.jobs-bulk label')].find((l) => /Select all/.test(l.textContent)).querySelector('input')
all.click()
await sleep(300)
btn(/^Restore selected$/).click()
await sleep(300)
const ask = document.querySelector('.modal.jobs-confirm')?.innerText ?? ''
btn(/^Restore$/, document.querySelector('.modal.jobs-confirm')).click()
await sleep(1000)
const archLabel = btn(/^Archive \(/, document.querySelector('.jobs-views'))?.textContent ?? document.querySelector('.jobs-views').innerText
btn(/^Jobs$/, document.querySelector('.jobs-views')).click()
await sleep(400)
const inList = document.querySelectorAll('.jobs-list .job-row').length
return { persisted, deletedNote, ask, archLabel, inList, pass: persisted === 50 && deletedNote && /Put 50 jobs back/.test(ask) && /Archive \(0\)/.test(archLabel) && inList === 50 }
