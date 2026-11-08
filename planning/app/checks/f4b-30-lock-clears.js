const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
const sb = [...document.querySelectorAll('button')].find((b) => b.getAttribute('title')?.startsWith('Storyboard'))
if (sb && sb.getAttribute('aria-pressed') !== 'true') sb.click()
const loaded = () => [...document.querySelectorAll('img.scene-shot')].filter((i) => i.naturalWidth > 0).length
let before = 0
for (let i = 0; i < 20; i++) { await wait(1000); before = loaded(); if (before >= 13) break }
const snap = await window.api.library.snapshot()
const domain = snap.assets.find((a) => a.domain)?.domain
await window.api.library.protectLock([domain])
await wait(2000)
const after = loaded()
const tiles = document.querySelectorAll('.sb-tile').length
await wait(5000)
return { domain, tiles, picturesBeforeLock: before, picturesAfterLock: after, picturesAfter7s: loaded(), anyDataUrl: [...document.querySelectorAll('img.scene-shot')].filter((i) => i.src.startsWith('data:')).length }
