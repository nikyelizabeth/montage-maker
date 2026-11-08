const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent.trim()))
btn(/^Storage and cache/)?.click()
await wait(1200)
const res = { storage: document.body.innerText.includes('Search by meaning') || !!document.querySelector('[role=dialog]') }
const sm = [...document.querySelectorAll('button')].find((b) => /Search by meaning needs/.test(b.title))
res.searchModelBtn = sm?.textContent.trim() ?? null
sm?.click()
await wait(1500)
const dlg = [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText)
res.dialogs = dlg.map((t) => t.slice(0, 700))
res.models = await window.api.models.status()
return res
