const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t, root = document) => [...root.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Download update', document.querySelector('.updates-dialog'))?.click()
let last = ''
for (let i = 0; i < 40; i++) {
  await wait(500)
  last = document.querySelector('[data-testid="updates-status"]')?.innerText ?? ''
  if (/downloaded and verified|Unable|could not|failed/i.test(last)) break
}
return { status: last, buttons: [...document.querySelectorAll('.updates-dialog .row button')].map((b) => b.textContent.trim()) }
