const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
for (let i = 0; i < 4; i++) { btn(/^Close$/)?.click(); await wait(300) }
const res = {}
await window.api.library.clearAnalysis()
await wait(1500)
res.statusBefore = await window.api.library.indexStatus()
const lock = btn(/Lock$/)
res.lockBtn = lock?.textContent.trim()
lock?.click()
await wait(2500)
res.body = document.body.innerText.slice(0, 400)
try { res.statusAfter = await window.api.library.indexStatus() } catch (e) { res.statusAfter = 'ERR ' + e.message }
return res
