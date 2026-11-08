const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
for (let i = 0; i < 3; i++) { btn(/^Close$/)?.click(); await wait(200) }
const res = {}
const base = 'C:\\Users\\nickh\\Projects\\montage-maker-dev\\planning\\spikes\\tm\\'
try { res.imp = await window.api.library.import([base + 'many'], 'reference', null, true, 'keep') } catch (e) { res.imp = 'ERR ' + e.message }
await wait(4000)
res.s1 = await window.api.library.indexStatus()
await wait(3000)
res.s2 = await window.api.library.indexStatus()
const lock = btn(/Lock$/)
res.lockBtn = lock?.textContent.trim()
lock?.click()
await wait(2500)
res.body = document.body.innerText.slice(0, 500)
try { res.s3 = await window.api.library.indexStatus() } catch (e) { res.s3 = 'ERR ' + e.message }
return res
