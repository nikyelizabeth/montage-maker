const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btns = () => [...document.querySelectorAll('button')]
const btn = (p) => btns().find((b) => p(b.textContent.trim()))
await sleep(500)
btn((t) => t === 'Export')?.click()
await sleep(2000)
const dialog = document.querySelector('.modal, dialog, [role="dialog"]')
const go = [...(dialog ?? document).querySelectorAll('button')].filter((b) => /^(Export|Render|Start|Add)/.test(b.textContent.trim()) && !b.disabled).pop()
if (!go) return { error: 'no start', text: dialog?.innerText.slice(0, 700) }
const label = go.textContent.trim(); go.click()
for (let i = 0; i < 200; i++) {
  await sleep(1000)
  const jobs = await window.api.jobs.list()
  if (jobs.length && jobs.every((j) => !['running','queued'].includes(j.status))) return { label, secs: i, jobs: jobs.map((j) => ({ s: j.status, e: j.error, o: j.outputs })) }
}
return { label, error: 'timeout' }
