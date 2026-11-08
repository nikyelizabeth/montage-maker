const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const btn = (t) => [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
btn('Montage')?.click()
await wait(600)
btn('From Library')?.click()
await wait(1500)
const dlg = document.querySelector('[role=dialog]')
const find = (t) => [...dlg.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
find('select all')?.click()
await wait(500)
find('Add to project')?.click()
await wait(5000)
const p = window.__mmPreview?.project
return { dialogOpen: !!document.querySelector('[role=dialog]'), media: p?.media?.length, prot: p?.media?.filter((m) => /^mmlib|protected/i.test(m.path) || m.protected).map((m) => ({ id: m.id, path: m.path, name: m.name })), last: p?.media?.slice(-4).map((m) => ({ id: m.id, name: m.name, path: m.path })) }
