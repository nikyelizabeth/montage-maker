// Locked: "Switch user / home" → home page (still locked); the tile → unlock screen; a wrong PIN is refused and counted; the right PIN opens the app.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const keypad = (digits) => { for (const d of digits) [...document.querySelectorAll('.keypad button')].find((b) => b.textContent === d).click() }
document.querySelector('[data-action="home"]').click()
await sleep(300)
const home = !!document.querySelector('.home-page')
const lockedLabel = document.querySelector('.home-tile .small')?.textContent
const noAutoOpen = !document.querySelector('.home-auto')
const stillLocked = (await window.api.security.get()).locked
document.querySelector('.home-tile').click()
await sleep(300)
const unlockShown = document.querySelector('.lock-box')?.dataset.unlockMethod === 'pin'
keypad('9999')
await sleep(800)
const wrong = document.querySelector('.lock-error')?.textContent ?? ''
const s1 = await window.api.security.get()
keypad('1234')
await sleep(1200)
const s2 = await window.api.security.get()
const appShown = !document.querySelector('.lock-screen') && !document.querySelector('.app')?.inert
return { home, lockedLabel, noAutoOpen, stillLocked, unlockShown, wrong, lockedAfterWrong: s1.locked, unlocked: !s2.locked, appShown,
  pass: home && /Locked/.test(lockedLabel ?? '') && noAutoOpen && stillLocked && unlockShown && /Wrong PIN/.test(wrong) && s1.locked && !s2.locked && appShown }
