const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const out = {}
const d = document.querySelector('[role=dialog],.modal,.dialog')
const c = d && [...d.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Close')
if (c) c.click()
await sleep(600)
const u = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === '↶')
out.undoBtn = !!u
u.click()
await sleep(1500)
const p = window.__mmPreview.project
const ids = new Set(p.media.map((m) => m.id))
const clips = p.arrangement.scenes.flatMap((s) => (s.panels || []).flatMap((q) => q.clips))
out.media = p.media.length
out.clips = clips.length
out.orphan = clips.filter((x) => x.sourceId && !ids.has(x.sourceId)).length
out.hasAll = ['clip01.mp4', 'clip01-copy.mp4', 'clip05-copy.mp4', 'photo03-copy.png', 'photo07-again.png'].every((n) => p.media.some((m) => m.name === n))
return out
