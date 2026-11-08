// AI-GUIDED-total: Apply the last pending card (choose option index OPT first), report the duration.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dur = () => window.__mmPreview?.project?.arrangement?.duration
const before = dur()
const card = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
const OPT = 0
const radios = [...card.querySelectorAll('[data-testid="assistant-options"] input')]
if (radios[OPT] && !radios[OPT].checked) {
  radios[OPT].click()
  await wait(500)
}
const card2 = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
const lengthLine = [...card2.querySelectorAll('.assistant-note')].map((n) => n.innerText)
;[...card2.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith('Apply'))?.click()
await wait(3500)
const last = [...document.querySelectorAll('[data-testid="assistant-change"]')].at(-1)
return { before, after: dur(), lengthLine, status: last?.dataset.status, error: last?.querySelector('.assistant-change-error')?.innerText ?? null, scenes: window.__mmPreview?.project?.arrangement?.scenes?.length }
