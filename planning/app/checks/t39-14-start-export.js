const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const dlg = [...document.querySelectorAll('[role=dialog]')].find((d) => d.innerText.startsWith('Export video'))
const go = [...dlg.querySelectorAll('button')].filter((b) => b.innerText.trim() === 'Export').pop()
out.found = !!go
go?.click()
await sleep(4000)
out.after = (document.querySelector('[role=dialog]')?.innerText ?? '').slice(0, 300)
out.info = await window.api.profile.signOutInfo()
return out
