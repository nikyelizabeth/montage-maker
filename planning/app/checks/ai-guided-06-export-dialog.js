// AI-GUIDED: open the export dialog, read "Before you export", click the YouTube / Phone quick choice.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Export' && !b.closest('.modal'))
btn?.click()
await wait(2500)
const sec = document.querySelector('[data-testid="export-checks"]')
if (!sec) return { pass: false, why: 'no section', modal: !!document.querySelector('.export-dialog') }
const read = () => ({
  items: [...sec.querySelectorAll('[data-testid="export-check"]')].map((li) => ({ kind: li.dataset.kind, sev: li.dataset.severity, text: li.innerText.replace(/\s+/g, ' ').slice(0, 220), buttons: [...li.querySelectorAll('button')].map((b) => b.textContent.trim()) })),
  clear: !!sec.querySelector('[data-testid="export-checks-clear"]')
})
const checks = read()
document.querySelector('[data-testid="export-target-phone"]')?.click()
await wait(800)
const advice = document.querySelector('[data-testid="export-target-advice"]')?.innerText ?? null
const res = document.querySelector('select[aria-label="Size"]')?.value
sec.scrollIntoView?.({ block: 'start' })
return { checks, advice, sizeAfterPhone: res }
