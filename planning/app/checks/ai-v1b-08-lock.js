// Test-only PIN 4821 on the isolated fresh data folder. Lock mid-run, sample indexStatus, unlock, sample again.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
for (let i = 0; i < 3; i++) { btn(/^(Done|Close)$/)?.click(); await wait(200) }
const res = { samples: [] }
const st = async (tag) => { let s; try { s = await window.api.library.indexStatus() } catch (e) { s = 'ERR ' + e.message } res.samples.push({ tag, s }) }
res.pin = await window.api.security.setPrimary('', 'pin', '4821')
await wait(500)
await st('before-lock')
await window.api.security.lock()
await wait(1500)
await st('locked+1.5s')
res.lockedBody = document.body.innerText.slice(0, 200)
await wait(6000)
await st('locked+7.5s')
await wait(6000)
await st('locked+13.5s')
return res
