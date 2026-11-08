// AI-GUIDED: the no-model form path. Open the panel, fill the form (1 minute, fast, auto panels), plan, read the card.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const setVal = (el, v) => {
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v)
  el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
}
if (!document.querySelector('[data-testid="assistant-panel"]')) {
  ;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Assistant')?.click()
  await wait(1500)
}
const before = window.__mmPreview?.project?.arrangement?.duration ?? null
document.querySelector('[data-testid="assistant-make-montage"]')?.click()
await wait(500)
const form = document.querySelector('[data-testid="assistant-guided-form"]')
if (!form) return { pass: false, why: 'no form' }
setVal(form.querySelector('input[aria-label="Length in minutes"]'), '1')
setVal(form.querySelector('select[aria-label="Pace"]'), 'fast')
await wait(300)
document.querySelector('[data-testid="assistant-guided-go"]')?.click()
await wait(2500)
const card = document.querySelector('[data-testid="assistant-change"]')
return {
  before,
  msgs: [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 400)),
  card: !!card,
  head: card?.querySelector('.assistant-change-head')?.innerText,
  note: card?.querySelector('.assistant-note')?.innerText,
  lengthNote: [...(card?.querySelectorAll('.assistant-note') ?? [])].map((n) => n.innerText),
  buttons: [...(card?.querySelectorAll('button') ?? [])].map((b) => b.textContent.trim())
}
