// DAW-B2: replug after the simulated unplug: the service reopens the device without an app restart.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim() === t)
const before = document.querySelector('[data-testid=audio-status]').textContent
btn('Simulate replug').click()
let status = before
for (let i = 0; i < 20 && !status.startsWith('Open'); i++) {
  await sleep(250)
  status = document.querySelector('[data-testid=audio-status]').textContent
}
return { before, after: status, toneEnabled: !btn('Test tone')?.disabled }
