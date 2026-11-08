// As a guest: write some data (settings), then open the Profile dialog and the sign-out warning.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const s = await window.api.getSettings()
if (s) { s.performance = s.performance; await window.api.setSettings({ ...s, ui: { ...s.ui, zoom: 1.1 } }) }
const more = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === '⋯')
more.click()
await sleep(500)
const item = [...document.querySelectorAll('button,[role=menuitem]')].find((b) => /^Profile/.test(b.innerText.trim()))
item?.click()
await sleep(600)
const dlg = document.querySelector('[aria-labelledby="profile-title"]')
const out = { wroteSettings: !!s, profileDialog: dlg?.innerText ?? null }
const so = [...(dlg?.querySelectorAll('button') ?? [])].find((b) => b.innerText.includes('Sign out'))
so?.click()
await sleep(800)
out.signOutDialog = document.querySelector('[aria-labelledby="signout-title"]')?.innerText ?? null
return out
