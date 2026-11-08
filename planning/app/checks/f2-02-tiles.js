const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const home = [...document.querySelectorAll('.home-box button')].find((b) => /Tester/.test(b.textContent))
home?.click()
await wait(2500)
const e = window.__mmPreview
e.pause()
const sb = [...document.querySelectorAll('button')].find((b) => b.getAttribute('title')?.startsWith('Storyboard'))
if (sb && sb.getAttribute('aria-pressed') !== 'true') sb.click()
await wait(5000)
return {
  home: !!home,
  scenes: e.project.arrangement.scenes.map((s) => ({ id: s.id, start: s.start, dur: s.duration })),
  shots: [...document.querySelectorAll('img.scene-shot')].map((i) => ({ w: i.naturalWidth, h: i.naturalHeight, ok: i.complete })),
  tiles: document.querySelectorAll('.sb-tile').length,
  playhead: e.now()
}
