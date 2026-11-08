const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
const sb = [...document.querySelectorAll('button')].find((b) => b.getAttribute('title')?.startsWith('Storyboard'))
if (sb && sb.getAttribute('aria-pressed') !== 'true') sb.click()
const seen = []
for (let i = 0; i < 12; i++) {
  await wait(1000)
  seen.push([...document.querySelectorAll('img.scene-shot')].filter((x) => x.naturalWidth > 0).length)
}
return {
  scenes: e.project.arrangement.scenes.length,
  tiles: document.querySelectorAll('.sb-tile').length,
  shots: [...document.querySelectorAll('img.scene-shot')].map((i) => ({ w: i.naturalWidth, ok: i.complete, len: i.src.length })),
  loadedOverTime: seen,
  playhead: e.now(), playing: !!e.playing
}
