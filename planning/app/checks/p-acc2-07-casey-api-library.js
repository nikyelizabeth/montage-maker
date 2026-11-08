const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const close = [...document.querySelectorAll('[aria-labelledby="pm-title"] button')].find((b) => b.innerText.trim() === 'Close')
close?.click()
await sleep(300)
try { out.setSettings = await window.api.profiles.setAccountSettings({ selfSignup: false, guest: false }) } catch (e) { out.setSettingsErr = String(e).slice(0, 200) }
try { out.accountSettingsAfter = await window.api.profiles.accountSettings?.() } catch (e) { out.asErr = String(e).slice(0, 200) }
const cancel = [...document.querySelectorAll('[aria-labelledby="profile-title"] button')].find((b) => b.innerText.trim() === 'Cancel')
cancel?.click()
await sleep(300)
const lib = [...document.querySelectorAll('button,[role=tab]')].find((b) => b.innerText.trim() === 'Library')
lib?.click()
await sleep(1500)
out.library = document.body.innerText.slice(0, 700)
return out
