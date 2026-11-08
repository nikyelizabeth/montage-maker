// After a restart with an app lock: the home page comes first (locked, no auto-open choice); the tile leads to the password field.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 40 && !document.querySelector('.home-page'); i++) await sleep(250)
const home = !!document.querySelector('.home-page')
const name = document.querySelector('.home-name')?.textContent
const locked = (await window.api.security.get()).locked
const noAuto = !document.querySelector('.home-auto')
const r = { home, name, locked, noAuto }
return { ...r, pass: home && name === 'Alex Rivera' && locked && noAuto }
