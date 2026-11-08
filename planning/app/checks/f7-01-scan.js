// F7: first-run clicks, then scan the GIF test folder through the app's own scan and report the kinds.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 4; i++) {
  const b = [...document.querySelectorAll('button')].find((x) => /^(Finish later|Skip|Not now|No protection|Continue|Done)/i.test(x.textContent.trim()))
  if (!b) break
  b.click()
  await wait(500)
}
const dir = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\gif'
const items = []
let done = null
const off1 = window.api.onScanPage((p) => items.push(...p.media))
const off2 = window.api.onScanDone((s) => (done = s))
await window.api.startScan([dir], false)
for (let i = 0; i < 100 && !done; i++) await wait(200)
off1()
off2()
return { done: !!done, items: items.map((m) => ({ name: m.name, kind: m.kind, dur: m.naturalDuration, w: m.width, h: m.height })) }
