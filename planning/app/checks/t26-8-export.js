const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await sleep(800)
const btn = (p) => [...document.querySelectorAll('button')].find((b) => p(b.textContent.trim()))
btn((t) => t === 'Export')?.click()
await sleep(2000)
const dialog = document.querySelector('.modal, dialog, [role="dialog"]')
const text = (dialog?.innerText ?? '').slice(0, 1500)
const go = [...(dialog ?? document).querySelectorAll('button')].filter((b) => /^(Export|Render|Start|Add)/.test(b.textContent.trim()) && !b.disabled).pop()
if (!go) return { error: 'no start', text }
const label = go.textContent.trim(); go.click()
for (let i = 0; i < 240; i++) {
  await sleep(1000)
  const jobs = await window.api.jobs.list()
  if (jobs.length && jobs.every((j) => !['running', 'queued'].includes(j.status))) return { label, secs: i, hdrUi: /HDR/.test(text), saveTo: (text.match(/Save to[\s\S]{0,160}/) ?? [''])[0], jobs: jobs.map((j) => ({ s: j.status, e: j.error, o: j.outputs })) }
}
return { label, error: 'timeout' }
