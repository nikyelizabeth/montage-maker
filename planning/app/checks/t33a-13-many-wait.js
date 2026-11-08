const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
for (let i = 0; i < 40; i++) {
  out.n = window.__mmPreview.project.media.length
  if (out.n >= 3026) break
  await sleep(1500)
}
out.waited = true
out.dialog = (document.querySelector('[role=dialog],.modal,.dialog')?.innerText || '').replace(/\n+/g, ' | ').slice(0, 300)
return out
