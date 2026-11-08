const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await sleep(4000)
const out = {}
out.media = window.__mmPreview.project.media.map((m) => m.name + ':' + m.kind)
out.n = out.media.length
out.header = [...document.querySelectorAll('h2')].map((x) => x.textContent.trim().replace(/\s+/g, ' ')).filter((t) => t.startsWith('Media'))
out.dialogs = [...document.querySelectorAll('[role=dialog],.modal')].map((d) => d.textContent.trim().replace(/\s+/g, ' ').slice(0, 300))
return out
