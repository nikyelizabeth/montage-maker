// T40: select all in the From Library picker, add to the project.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const dlg = document.querySelector('[role=dialog]')
const find = (t) => [...dlg.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(t))
find('select all')?.click()
await wait(500)
find('Add to project')?.click()
await wait(5000)
const p = window.__mmPreview?.project
return { dialogOpen: !!document.querySelector('[role=dialog]'), media: p?.media?.length, kinds: p?.media?.reduce((a, m) => ((a[m.kind] = (a[m.kind] ?? 0) + 1), a), {}), withAsset: p?.media?.filter((m) => m.assetId).length, scenes: p?.arrangement?.scenes?.length, dur: p?.arrangement?.scenes?.reduce((a, s) => a + s.duration, 0) }
