// B11 setup step: answer the "Save changes to t16-6?" prompt with Don't save, so the saved file opens.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === "Don't save")
if (!b) return { pass: false, why: 'no prompt' }
b.click()
await wait(2500)
const e = window.__mmPreview
return { pass: !e?.project?.render?.effects?.background, scenes: e?.project?.arrangement?.scenes?.length, layerMedia: (e?.project?.layerMedia ?? []).length }
