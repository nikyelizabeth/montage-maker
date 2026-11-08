const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const e = window.__mmPreview
e.pause()
const sb = [...document.querySelectorAll('button')].find((b) => b.getAttribute('title')?.startsWith('Storyboard'))
if (sb && sb.getAttribute('aria-pressed') !== 'true') sb.click()
await wait(5000)
return {
  sb: !!sb,
  pressed: sb?.getAttribute('aria-pressed'),
  shots: [...document.querySelectorAll('img.scene-shot')].map((i) => ({ w: i.naturalWidth, ok: i.complete })),
  tiles: document.querySelectorAll('.sb-tile').length,
  playhead: e.now()
}
