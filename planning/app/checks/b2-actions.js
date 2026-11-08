// DAW-B2: change buffer size, play the test tone (level moves), simulate unplug, then replug. Drives the UI like a user.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const q = (s) => document.querySelector(s)
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const setSel = (el, v) => {
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, v)
  el.dispatchEvent(new Event('change', { bubbles: true }))
}
const out = {}
const sels = [...document.querySelectorAll('.mu-audio-grid select')]
setSel(sels[4], '256')
await sleep(800)
out.afterBuffer = { select: sels[4].value, status: q('[data-testid=audio-status]').textContent, buffer: q('[data-testid=audio-buffer]').textContent }
// tone
btn('Test tone').click()
let peak = 0
const seen = []
for (let i = 0; i < 12; i++) {
  await sleep(150)
  const m = document.querySelector('[aria-label="Output peak"]')
  seen.push(m?.getAttribute('aria-valuenow'))
}
out.toneMeterValues = seen
out.toneMoved = new Set(seen).size > 1
out.toneButton = btn('Stop test tone') ? 'shows Stop' : 'no Stop'
out.xruns = q('[data-testid=audio-xruns]').textContent
btn('Stop test tone')?.click()
await sleep(500)
// unplug
btn('Simulate unplug').click()
await sleep(1200)
out.unplugged = { status: q('[data-testid=audio-status]').textContent, reconnect: !!btn('Reconnect'), toneDisabled: btn('Test tone')?.disabled }
return out
