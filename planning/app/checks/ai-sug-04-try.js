// AI-SUG: one Suggest try per request in REQS[IDX]; records the card, rejects it so the project stays as it is.
const REQ = window.__sgReq ?? 'Remove the last scene.'
const TRIES = window.__sgTries ?? 10
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (sel, t) => [...document.querySelectorAll(sel)].find((b) => b.textContent.trim() === t)
if (!document.querySelector('[data-testid="assistant-panel"]')) {
  const ab = document.querySelector('[data-testid="assistant-btn"]') ?? btn('button', 'Assistant')
  ab?.click()
  await wait(1200)
}
btn('.assistant-modes button', window.__sgMode ?? 'Suggest')?.click()
await wait(400)
const results = []
for (let n = 0; n < TRIES; n++) {
  btn('.tutorial-head button', 'New chat')?.click()
  await wait(300)
  const t0 = Date.now()
  const ta = document.querySelector('.assistant-input textarea')
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, REQ)
  ta.dispatchEvent(new Event('input', { bubbles: true }))
  await wait(300)
  btn('.assistant-input button', 'Send')?.click()
  for (let i = 0; i < 100; i++) {
    await wait(1500)
    if (i > 1 && !document.querySelector('[data-testid="assistant-thinking"]')) break
  }
  const cards = [...document.querySelectorAll('[data-testid="assistant-change"]')]
  const c = cards[cards.length - 1]
  const msgs = [...document.querySelectorAll('.assistant-msg:not(.thinking)')].map((m) => m.innerText.replace(/\s+/g, ' ').slice(0, 220))
  results.push({ s: Math.round((Date.now() - t0) / 1000), status: c?.dataset.status ?? null, card: c ? c.innerText.replace(/\s+/g, ' ').slice(0, 200) : null, last: msgs[msgs.length - 1] })
  if (window.__sgKeep !== true) [...(c?.querySelectorAll('button') ?? [])].find((b) => b.textContent.trim() === 'Reject')?.click()
  await wait(300)
}
return { req: REQ, results, scenes: window.__mmPreview.project.arrangement.scenes.map((s) => `${s.id} ${s.duration.toFixed(2)}`) }
