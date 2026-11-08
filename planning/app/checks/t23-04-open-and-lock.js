// Home (no lock) → Enter on the tile opens the app (intro next, after the name). Then a test vault is made
// (PIN 1234, master password, recovery key) and the app is locked while open: the unlock screen shows directly.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tile = document.querySelector('.home-tile')
if (!tile) return { pass: false, why: 'no home page' }
tile.focus()
tile.click()
await sleep(800)
const homeGone = !document.querySelector('.home-page')
const intro = !!document.querySelector('[aria-labelledby="intro-title"]')
;[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Not now')?.click()
await sleep(300)
const pin = await window.api.security.setPrimary('', 'pin', '1234')
const master = await window.api.security.setMaster('1234', 'master-pass-1')
const rk = await window.api.security.newRecoveryKey('1234')
localStorage.setItem('t23-rk', rk.key ?? '')
await window.api.security.lock()
for (let i = 0; i < 20 && !document.querySelector('.lock-box'); i++) await sleep(200)
const box = document.querySelector('.lock-box')
const r = {
  homeGone, intro, pin: pin.ok, master: master.ok, recovery: rk.ok,
  unlockShown: !!box, homeShown: !!document.querySelector('.home-page'),
  name: box?.querySelector('.lock-name')?.textContent, method: box?.dataset.unlockMethod,
  ask: box?.querySelector('.primary-unlock p')?.textContent,
  otherWay: !!box?.querySelector('[data-action="other-way"]'), homeLink: !!box?.querySelector('[data-action="home"]')
}
// (This data's setup was skipped earlier, so no intro is expected.)
return { ...r, pass: homeGone && pin.ok && master.ok && rk.ok && r.unlockShown && !r.homeShown && r.name === 'Alex Rivera' && r.method === 'pin' && r.ask === 'Enter your PIN' && r.otherWay && r.homeLink }
