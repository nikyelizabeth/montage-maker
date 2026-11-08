const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = () => window.__mmPreview
const vis = (sel) => [...document.querySelectorAll(sel)].filter((b) => b.offsetParent !== null)
e().pause(); e().seek(3.2); await wait(600)
vis('button[aria-label="Reverse"]')[0].click()
await wait(900)
const s = e().getState()
return { time: +e().now().toFixed(2), dir: s.dir, playing: s.playing, skipped: s.skipped, badges: vis('[aria-label="Reverse playback"]').map((x) => x.textContent), previewBars: vis('[aria-label="Transport"]').length }
