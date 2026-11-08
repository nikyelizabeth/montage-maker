// Queues one tiny export through the Export dialog (the current 6-photo test project) and waits for it.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re, root = document) => [...root.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()) && !b.disabled)
const before = (await window.api.jobs.list()).length
const close = document.querySelector('.modal') && btn(/^Close$/, document.querySelector('.modal'))
if (close) {
  close.click()
  await sleep(500)
}
btn(/^Export$/).click()
await sleep(1500)
const dlg = document.querySelector('.modal.export-dialog') ?? document.querySelector('.modal')
if (!dlg) return { pass: false, why: 'no export dialog' }
const go = [...dlg.querySelectorAll('button.primary')].find((b) => /^Export/.test(b.textContent.trim()))
if (!go) return { pass: false, why: 'no export button', buttons: [...dlg.querySelectorAll('button')].map((b) => b.textContent.trim()) }
if (go.disabled) return { pass: false, why: 'export disabled', text: dlg.innerText.slice(0, 600) }
go.click()
for (let i = 0; i < 60; i++) {
  await sleep(1000)
  // An "already exists" question: take the offered new name.
  const m = document.querySelector('.modal')
  const alt = m && btn(/keep both|new name|rename|use .*name/i, m)
  if (alt) alt.click()
  const jobs = await window.api.jobs.list()
  const last = jobs[jobs.length - 1]
  if (jobs.length > before && last.status === 'done') return { pass: true, id: last.id, outputs: last.outputs }
  if (jobs.length > before && last.status === 'failed') return { pass: false, error: last.error }
}
return { pass: false, why: 'timeout', modal: document.querySelector('.modal')?.innerText.slice(0, 400) }
