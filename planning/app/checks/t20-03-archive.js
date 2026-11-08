// Archive a job from its row, find it in the Archive view (search + sort), restore it, then archive it again for the screenshot.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const close = document.querySelector('.modal') && btn(/^Close$/, document.querySelector('.modal'))
if (close) close.click()
btn(/^Jobs$/, document.querySelector('header') ?? document).click()
await sleep(600)
const ID = '51ffb638-84f6-442f-87f6-c5158659c7c4'
const row = () => document.querySelector(`.job-row[data-job="${ID}"]`)
const view = (re) => btn(re, document.querySelector('.jobs-views'))
view(/^Jobs$/).click()
await sleep(300)
if (!row()) return { pass: false, why: 'row not in list' }
btn(/^Archive$/, row()).click()
await sleep(700)
const goneFromList = !row()
view(/^Archive \(/).click()
await sleep(400)
const inArchive = !!row()
const archLabel = view(/^Archive \(/).textContent
const search = document.querySelector('.jobs-bulk input[type=search]')
const set = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
set(search, 'zzz-nothing')
await sleep(300)
const hiddenBySearch = !row() && /No archived jobs match/.test(document.querySelector('.jobs-panel').innerText)
set(search, 'montage')
await sleep(300)
const foundBySearch = !!row()
const archived = (await window.api.jobs.list()).find((j) => j.id === ID)?.archivedAt
// Restore from the row.
btn(/^Restore to list$/, row()).click()
await sleep(700)
const restoredGone = !row()
view(/^Jobs$/).click()
await sleep(400)
const backInList = !!row()
// Archive again so the Archive view screenshot has it.
btn(/^Archive$/, row()).click()
await sleep(700)
view(/^Archive \(/).click()
await sleep(400)
set(document.querySelector('.jobs-bulk input[type=search]'), '')
await sleep(300)
const res = { goneFromList, inArchive, archLabel, hiddenBySearch, foundBySearch, archivedAt: archived, restoredGone, backInList }
return { ...res, pass: goneFromList && inArchive && hiddenBySearch && foundBySearch && !!archived && restoredGone && backInList && !!row() }
