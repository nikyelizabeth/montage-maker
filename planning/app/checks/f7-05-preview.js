// F7: open the preview step and seek into the still GIF's part.
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
;[...document.querySelectorAll('button, [role="button"]')].find((b) => /^4\s*Preview/.test(b.textContent.trim()))?.click()
await wait(2500)
const eng = window.__mmPreview
return { hasEngine: !!eng, playing: !!eng?.playing, canvases: document.querySelectorAll('canvas, video').length }
